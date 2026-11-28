
const API_URL = "http://127.0.0.1:3000/ambientes";

// Função reutilizável para consultar a API.
async function requisitarAPI(caminho = "", opcoes = {}) {
  const resposta = await fetch(`${API_URL}${caminho}`, {
    ...opcoes,
    credentials: "include",
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      ...opcoes.headers,
    },
  });

  const resultado = await resposta.json().catch(() => ({}));

  if (!resposta.ok) {
    throw new Error(
      resultado.erro || "Não foi possível realizar a operação."
    );
  }

  return resultado;
}


export async function listarAmbientes() {
  const resultado = await requisitarAPI();
  return resultado.dados;
}


export async function buscarAmbientePorId(id) {
  const resultado = await requisitarAPI(`/${id}`);
  return resultado.dados;
}


export async function cadastrarAmbiente(dados) {
  return requisitarAPI("", {
    method: "POST",
    body: JSON.stringify({
      nome: dados.nome,
      max_pessoas: dados.max_pessoas,
    }),
  });
}


export async function atualizarAmbiente(id, dados) {
  return requisitarAPI(`/${id}`, {
    method: "PUT",
    body: JSON.stringify({
      nome: dados.nome,
      max_pessoas: dados.max_pessoas,
    }),
  });
}

export async function excluirAmbiente(id) {
  return requisitarAPI(`/${id}`, {
    method: "DELETE",
  });
}