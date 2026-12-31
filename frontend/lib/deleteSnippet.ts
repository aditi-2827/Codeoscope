export async function deleteSnippet(apiBase: string, id: string, token: string) {
  const response = await fetch(`${apiBase}/api/history/${encodeURIComponent(id)}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) throw new Error("Could not delete snippet");
}
