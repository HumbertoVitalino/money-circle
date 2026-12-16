// @vitest-environment jsdom
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ExportDataForm, fetchExport, fileNameOf } from "./ExportDataForm";

// F5, NFR9.24, NFR14.6: the profile item posts to the export and saves only the CSV itself.
const CSV = "﻿Data;Organizador;Tipo;Categoria;Valor;Descrição;Quem registrou\r\n";

function csvResponse(): Response {
  return new Response(CSV, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="orcabeto-lancamentos-2026-12-03.csv"',
    },
  });
}

describe("ExportDataForm", () => {
  it("is a POST form to the export and saves the file with the server's name", async () => {
    const send = vi.fn(async () => csvResponse()) as unknown as typeof fetch;
    const save = vi.fn();
    const { container } = render(
      <ExportDataForm
        label="Exportar meus dados (CSV)"
        action="/perfil/exportar"
        send={send}
        save={save}
      />,
    );
    const form = container.querySelector("form")!;
    expect(form).toHaveAttribute("method", "post");
    expect(form).toHaveAttribute("action", "/perfil/exportar");
    await userEvent.click(screen.getByTestId("profile-item-export"));
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
    expect(send).toHaveBeenCalledWith("/perfil/exportar", {
      method: "POST",
      credentials: "same-origin",
    });
    expect(save.mock.calls[0]![1]).toBe("orcabeto-lancamentos-2026-12-03.csv");
    expect(screen.queryByTestId("export-error")).not.toBeInTheDocument();
  });

  it("shows Não foi possível exportar with Tentar de novo, and no file, when it fails", async () => {
    const send = vi
      .fn()
      .mockResolvedValueOnce(new Response("Não foi possível exportar.", { status: 500 }))
      .mockResolvedValueOnce(csvResponse()) as unknown as typeof fetch;
    const save = vi.fn();
    render(
      <ExportDataForm label="Exportar meus dados (CSV)" action="/x" send={send} save={save} />,
    );
    await userEvent.click(screen.getByTestId("profile-item-export"));
    expect(await screen.findByTestId("export-error")).toHaveTextContent(
      "Não foi possível exportar.",
    );
    expect(save).not.toHaveBeenCalled();
    await userEvent.click(screen.getByTestId("export-retry"));
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
    expect(screen.queryByTestId("export-error")).not.toBeInTheDocument();
  });

  it("refuses an answer that is not the CSV, such as the sign-in page after a redirect", async () => {
    const html = new Response("<html></html>", {
      status: 200,
      headers: { "Content-Type": "text/html" },
    });
    await expect(
      fetchExport("/x", (async () => html) as unknown as typeof fetch),
    ).rejects.toThrow();
    await expect(
      fetchExport("/x", (async () => Promise.reject(new TypeError("offline"))) as typeof fetch),
    ).rejects.toThrow("offline");
    expect(fileNameOf(null)).toBe("orcabeto-lancamentos.csv");
  });
});
