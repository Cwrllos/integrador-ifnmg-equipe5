export class AmbientesView {
  constructor() {
    this.lista = document.getElementById("listaAmbientes");
    this.formulario = document.getElementById("formularioAmbiente");
    this.campoNome = document.getElementById("nomeAmbiente");
    this.campoCapacidade = document.getElementById("capacidadeAmbiente");
    this.tituloFormulario = document.getElementById(
      "tituloFormularioAmbiente"
    );
    this.botaoSalvar = document.getElementById("botaoSalvarAmbiente");
    this.botaoCancelar = document.getElementById("botaoCancelarEdicao");
    this.mensagem = document.getElementById("mensagemAmbientes");
  }

  mostrarMensagem(texto, erro = false) {
    this.mensagem.textContent = texto;
    this.mensagem.className = erro
      ? "mt-6 text-sm text-red-700"
      : "mt-6 text-sm text-green-800";
  }


  renderizarAmbientes(ambientes) {
    this.lista.replaceChildren();

    if (!ambientes.length) {
      const mensagem = document.createElement("p");
      mensagem.className = "text-gray-500";
      mensagem.textContent = "Nenhum ambiente cadastrado.";
      this.lista.appendChild(mensagem);
      return;
    }

    const container = document.createElement("div");
    container.className = "space-y-3";

    ambientes.forEach((ambiente) => {
      const card = document.createElement("div");
      card.className =
        "flex flex-wrap items-center justify-between gap-4 p-4 border border-gray-200 rounded-lg";

      const informacoes = document.createElement("div");

      const nome = document.createElement("h4");
      nome.className = "font-bold text-gray-800";
      nome.textContent = ambiente.nome;

      const capacidade = document.createElement("p");
      capacidade.className = "text-sm text-gray-500";
      capacidade.textContent =
        `Capacidade máxima: ${ambiente.max_pessoas} pessoas`;

      const identificador = document.createElement("p");
      identificador.className = "text-xs text-gray-400";
      identificador.textContent =
        `ID do ambiente: ${ambiente.id_ambiente}`;

      informacoes.append(nome, capacidade, identificador);

      const botaoEditar = document.createElement("button");
      botaoEditar.type = "button";
      botaoEditar.dataset.acao = "editar";
      botaoEditar.dataset.id = String(ambiente.id_ambiente);
      botaoEditar.className =
        "px-4 py-2 rounded-lg border border-green-700 text-green-800 hover:bg-green-50 font-semibold";
      botaoEditar.textContent = "Editar";

      const botaoExcluir = document.createElement("button");
        botaoExcluir.type = "button";
        botaoExcluir.dataset.acao = "excluir";
        botaoExcluir.dataset.id = String(ambiente.id_ambiente);
        botaoExcluir.className =
        "px-4 py-2 rounded-lg border border-red-600 text-red-700 hover:bg-red-50 font-semibold";
        botaoExcluir.textContent = "Excluir";

        const acoes = document.createElement("div");
        acoes.className = "flex flex-wrap gap-2";

    const sensores = ambiente.sensores || [];

    const possuiEntrada = sensores.some(
    (sensor) =>
    sensor.id_sensor === 1 &&
    sensor.tipo === "ENTRADA"
    );

    const possuiSaida = sensores.some(
      (sensor) =>
        sensor.id_sensor === 2 &&
        sensor.tipo === "SAIDA"
    );

    const monitoramentoAtivo = possuiEntrada && possuiSaida;

    const status = document.createElement("p");
    status.className = monitoramentoAtivo
      ? "text-sm font-semibold text-green-600"
      : "text-sm text-gray-500";

    status.textContent = monitoramentoAtivo
      ? "● Arduino vinculado a este ambiente"
      : "Monitoramento não ativo";

    informacoes.appendChild(status);

    const botaoAtivar = document.createElement("button");
    botaoAtivar.type = "button";
    botaoAtivar.dataset.acao = "ativar";
    botaoAtivar.dataset.id = String(ambiente.id_ambiente);

    botaoAtivar.className = monitoramentoAtivo
      ? "px-4 py-2 rounded-lg bg-gray-200 text-gray-500 font-semibold cursor-not-allowed"
      : "px-4 py-2 rounded-lg bg-green-700 text-white hover:bg-green-800 font-semibold";

    botaoAtivar.textContent = monitoramentoAtivo
      ? "Monitoramento ativo"
      : "Ativar monitoramento";

    botaoAtivar.disabled = monitoramentoAtivo;

    acoes.append(botaoAtivar, botaoEditar, botaoExcluir);
    card.append(informacoes, acoes);


            container.appendChild(card);
        });

        this.lista.appendChild(container);
  }


  preencherFormulario(ambiente) {
    this.campoNome.value = ambiente.nome;
    this.campoCapacidade.value = ambiente.max_pessoas;

    this.tituloFormulario.textContent = "Editar Ambiente";
    this.botaoSalvar.textContent = "Salvar Alterações";
    this.botaoCancelar.hidden = false;

    this.campoNome.focus();
  }


  limparFormulario() {
    this.formulario.reset();

    this.tituloFormulario.textContent = "Novo Ambiente";
    this.botaoSalvar.textContent = "Cadastrar Ambiente";
    this.botaoCancelar.hidden = true;
  }


  obterDadosFormulario() {
    const nome = this.campoNome.value.trim();
    const capacidade = Number(this.campoCapacidade.value);

    if (!nome) {
      throw new Error("Informe o nome do ambiente.");
    }

    if (
      !this.campoCapacidade.value.trim() ||
      !Number.isSafeInteger(capacidade) ||
      capacidade <= 0
    ) {
      throw new Error("Informe uma capacidade máxima válida.");
    }

    return {
      nome,
      max_pessoas: capacidade,
    };
  }

  definirSalvando(salvando) {
    this.botaoSalvar.disabled = salvando;
    this.botaoSalvar.classList.toggle("opacity-60", salvando);
  }
}
