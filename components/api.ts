/** Chamada JSON às APIs do sistema, com erro legível para a tela. */
export async function api<T>(
  path: string,
  options: { method?: string; body?: unknown } = {},
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      method: options.method ?? "GET",
      headers: options.body ? { "Content-Type": "application/json" } : undefined,
      body: options.body ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    throw new Error(
      "Sem conexão com o servidor. Confira a internet e tente de novo.",
    );
  }
  const data = (await response.json().catch(() => ({}))) as {
    error?: string;
  } & T;
  if (!response.ok) {
    throw new Error(
      data.error ??
        (response.status === 401
          ? "Sua sessão expirou. Entre de novo para continuar."
          : "Algo deu errado. Tente de novo."),
    );
  }
  return data;
}
