
import {
  obterTemaSalvo,
  salvarTema,
  buscarMeuPerfil,
  atualizarMeuPerfil,
  buscarStatusSistema,
  buscarAnaliseMensal,
} from "../models/configuracoes.model.js";

import { ConfiguracoesView } from "../views/configuracoes.view.js";

const view = new ConfiguracoesView();

function obterIdAmbienteAnalise() {
  const seletor = document.getElementById("filtroAmbienteAnalise");
  const id = Number(seletor?.value);

  if (!Number.isSafeInteger(id) || id <= 0) {
    throw new Error("Selecione um ambiente válido.");
  }

  return id;
}

async function carregarAmbientesAnalise() {
  const seletor = document.getElementById("filtroAmbienteAnalise");

  if (!seletor) return;

  try {
    const resposta = await fetch("http://127.0.0.1:3000/ambientes", {
      credentials: "include",
      cache: "no-store",
    });

    const resultado = await resposta.json();

    if (!resposta.ok) {
      throw new Error(resultado.erro || "Erro ao carregar ambientes.");
    }

    const ambientes = resultado.dados || [];

    seletor.replaceChildren();

    if (ambientes.length === 0) {
      seletor.add(new Option("Nenhum ambiente cadastrado", ""));
      seletor.disabled = true;
      return;
    }

    for (const ambiente of ambientes) {
      seletor.add(
        new Option(ambiente.nome, String(ambiente.id_ambiente))
      );
    }

    // Mantém o Laboratório TADS como padrão, se existir.
    const ambientePadrao = ambientes.some(
      (ambiente) => ambiente.id_ambiente === 1
    );

    seletor.value = ambientePadrao
      ? "1"
      : String(ambientes[0].id_ambiente);

    seletor.disabled = false;
  } catch (erro) {
    console.error("Erro ao carregar ambientes da análise:", erro);
    seletor.replaceChildren(
      new Option("Erro ao carregar ambientes", "")
    );
    seletor.disabled = true;
  }
}



let consultandoStatus = false;

async function carregarStatusSistema() {
  if (consultandoStatus) return;

  const painel = document.getElementById("painelStatusSistema");

  if (!painel) return;

  consultandoStatus = true;

  try {
    const dados = await buscarStatusSistema();
    view.renderizarStatusSistema(dados);
  } catch (erro) {
    console.error("Erro ao consultar status:", erro);

    painel.textContent =
      `Não foi possível consultar o status do sistema: ${erro.message}`;
  } finally {
    consultandoStatus = false;
  }
}


let carregandoAnalise = false;


async function carregarAnaliseMensal() {
  if (carregandoAnalise) return;

  const painel = document.getElementById("painelAnaliseDados");
  const campoMes = document.getElementById("filtroMesAnalise");
  const campoAno = document.getElementById("filtroAnoAnalise");

  if (!painel || !campoMes || !campoAno) return;

  const mes = Number(campoMes.value);
  const ano = Number(campoAno.value);

  if (
    !Number.isInteger(mes) ||
    mes < 1 ||
    mes > 12 ||
    !Number.isInteger(ano) ||
    ano < 2000 ||
    ano > 9999
  ) {
    painel.textContent = "Selecione um mês e um ano válidos.";
    return;
  }

  carregandoAnalise = true;

  try {
    const idAmbiente = obterIdAmbienteAnalise();
    const dados = await buscarAnaliseMensal(idAmbiente, mes, ano);
    view.renderizarAnaliseMensal(dados);
  } catch (erro) {
    console.error("Erro ao carregar análise mensal:", erro);
    painel.textContent =
      `Não foi possível carregar a análise: ${erro.message}`;
  } finally {
    carregandoAnalise = false;
  }
}


let gerandoPDF = false;

async function baixarRelatorioPDF() {
  if (gerandoPDF) return;

  const campoMes = document.getElementById("filtroMesAnalise");
  const campoAno = document.getElementById("filtroAnoAnalise");
  const botao = document.getElementById("botaoBaixarRelatorioPDF");

  const mes = Number(campoMes?.value);
  const ano = Number(campoAno?.value);

  if (
    !Number.isInteger(mes) ||
    mes < 1 ||
    mes > 12 ||
    !Number.isInteger(ano) ||
    ano < 2000 ||
    ano > 9999
  ) {
    alert("Selecione um mês e um ano válidos.");
    return;
  }

  gerandoPDF = true;

  if (botao) {
    botao.disabled = true;
  }

  try {

    const idAmbiente = obterIdAmbienteAnalise();
    const dados = await buscarAnaliseMensal(idAmbiente, mes, ano);

    // Atualiza os indicadores e o gráfico antes de exportar.
    view.renderizarAnaliseMensal(dados);

    // Gera o arquivo PDF.
    view.gerarRelatorioPDF(dados);
  } catch (erro) {
    console.error("Erro ao gerar relatório PDF:", erro);
    alert(erro.message || "Não foi possível gerar o PDF.");
  } finally {
    gerandoPDF = false;

    if (botao) {
      botao.disabled = false;
    }
  }
}


function selecionarTema(tema) {
  salvarTema(tema);
  view.aplicarTema(tema);
}


async function salvarPerfil() {
  const botao = document.getElementById("botaoSalvarPerfil");

  try {
    const dados = view.obterDadosPerfil();
    view.validarPerfil(dados);

    view.definirEstadoSalvamento(botao, true);

    const resultado = await atualizarMeuPerfil(dados);

    view.preencherPerfil(resultado.dados);
    alert(resultado.mensagem || "Perfil atualizado com sucesso!");
  } catch (erro) {
    console.error("Erro ao salvar perfil:", erro);
    alert(erro.message || "Não foi possível salvar as alterações.");
  } finally {
    if (botao) {
      view.definirEstadoSalvamento(botao, false);
    }
  }
}

async function iniciarConfiguracoes() {
  try {
    const resposta = await fetch(
      "http://127.0.0.1:3000/administradores/sessao",
      {
        credentials: "include",
        cache: "no-store",
      }
    );

    if (!resposta.ok) {
      window.location.replace("../auth/login.html");
      return;
    }
    await carregarAmbientesAnalise();

    try {
      const perfil = await buscarMeuPerfil();
      view.preencherPerfil(perfil);
    } catch (erro) {
      console.error("Erro ao carregar perfil:", erro);
      alert("Não foi possível carregar os dados do administrador.");
    }


    view.aplicarTema(obterTemaSalvo());

// Define o mês e o ano atuais como padrão.
const hoje = new Date();

const campoMesAnalise = document.getElementById("filtroMesAnalise");
const campoAnoAnalise = document.getElementById("filtroAnoAnalise");
const botaoFiltrarAnalise = document.getElementById("botaoFiltrarAnalise");

if (campoMesAnalise) {
  campoMesAnalise.value = String(hoje.getMonth() + 1);
}

if (campoAnoAnalise) {
  campoAnoAnalise.value = String(hoje.getFullYear());
}

botaoFiltrarAnalise?.addEventListener("click", () => {
  carregarAnaliseMensal();
});


const botaoBaixarPDF = document.getElementById(
  "botaoBaixarRelatorioPDF"
);

botaoBaixarPDF?.addEventListener("click", () => {
  baixarRelatorioPDF();
});




    document.querySelectorAll(".menu-item").forEach((item) => {
      item.addEventListener("click", () => {
        const acao = item.getAttribute("onclick") ?? "";

        if (acao.includes("'status'")) {
          carregarStatusSistema();
        }

        if (acao.includes("'analise'")) {
          carregarAnaliseMensal();
        }
      });
    });




    setInterval(() => {
      const abaStatus = document.getElementById("aba-status");

      if (abaStatus && !abaStatus.classList.contains("hidden")) {
        carregarStatusSistema();
      }
    }, 10000);


    // Botão Modo Claro
    view.botaoClaro?.addEventListener("click", () => {
      selecionarTema("claro");
    });

    // Botão Modo Escuro
    view.botaoEscuro?.addEventListener("click", () => {
      selecionarTema("escuro");
    });
    const botaoSair = document.getElementById("botaoSair");

    botaoSair?.addEventListener("click", async (evento) => {
        evento.preventDefault();
        await fazerLogout();
    });

    const botaoSalvar = document.getElementById("botaoSalvarPerfil");

      botaoSalvar?.addEventListener("click", (evento) => {
        evento.preventDefault();
        salvarPerfil();
      });

  } catch (erro) {
    console.error("Erro ao verificar sessão:", erro);
    window.location.replace("../auth/login.html");
  }

async function fazerLogout() {
  try {
    const resposta = await fetch(
      "http://127.0.0.1:3000/administradores/logout",
      {
        method: "POST",
        credentials: "include",
      }
    );

    if (!resposta.ok) {
      throw new Error("Não foi possível encerrar a sessão.");
    }

    window.location.replace("../auth/login.html");
  } catch (erro) {
    console.error("Erro ao sair:", erro);
    alert("Não foi possível sair do sistema. Tente novamente.");
  }
}

}


iniciarConfiguracoes();
