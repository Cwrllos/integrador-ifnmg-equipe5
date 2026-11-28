
export class ConfiguracoesView {
  constructor() {
    this.botaoClaro = document.getElementById("botaoTemaClaro");
    this.botaoEscuro = document.getElementById("botaoTemaEscuro");
  }


  preencherPerfil(dados) {
    const campoNome = document.getElementById("nomeAdministrador");
    const campoEmail = document.getElementById("emailAdministrador");

    if (campoNome) {
      campoNome.value = dados.nome ?? "";
    }

    if (campoEmail) {
      campoEmail.value = dados.email ?? "";
    }
  }

  obterDadosPerfil() {
    return {
      nome: document.getElementById("nomeAdministrador").value.trim(),
      email: document.getElementById("emailAdministrador").value.trim(),
    };
  }

  validarPerfil(dados) {
    if (!dados.nome || !dados.email) {
      throw new Error("Preencha o nome e o e-mail.");
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(dados.email)) {
      throw new Error("Informe um e-mail válido.");
    }
  }

  definirEstadoSalvamento(botao, salvando) {
    botao.disabled = salvando;
    botao.classList.toggle("opacity-70", salvando);
    botao.classList.toggle("cursor-not-allowed", salvando);

    const texto = botao.querySelector(".texto-botao");

    if (texto) {
      texto.textContent = salvando
        ? "Salvando..."
        : "Salvar Alterações";
    }
  }


  aplicarTema(tema) {
    const escuro = tema === "escuro";

    // Ativa ou desativa o tema escuro na página
    document.documentElement.classList.toggle("dark", escuro);

    // Atualiza a aparência das opções selecionadas
    this.destacarBotao(this.botaoClaro, !escuro);
    this.destacarBotao(this.botaoEscuro, escuro);
  }

  destacarBotao(botao, selecionado) {
    if (!botao) return;

    botao.classList.toggle("border-2", selecionado);
    botao.classList.toggle("border-primary", selecionado);
    botao.classList.toggle("bg-primary/5", selecionado);

    botao.classList.toggle("border", !selecionado);
    botao.classList.toggle("border-outline-variant", !selecionado);
    botao.classList.toggle("bg-surface", !selecionado);

    botao.setAttribute("aria-pressed", String(selecionado));
  }


renderizarStatusSistema(dados) {
  const painel = document.getElementById("painelStatusSistema");

  if (!painel) return;

  const arduino = dados.arduino ?? {};

  const apiOnline = dados.api === "online";
  const mysqlConectado = dados.mysql === "conectado";

  let statusArduino = "🔴 Desconectado";

  if (!arduino.habilitado) {
    statusArduino = "⚪ Desativado";
  } else if (arduino.conectado) {
    statusArduino = "🟢 Conectado";
  }

  const formatarData = (valor) => {
    if (!valor) return "Nenhuma informação disponível";

    const data = new Date(valor);

    if (Number.isNaN(data.getTime())) {
      return "Data inválida";
    }

    return data.toLocaleString("pt-BR");
  };

  painel.innerHTML = `
    <div class="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">

      <div class="p-5 rounded-xl border border-outline-variant bg-surface">
        <p class="text-sm text-on-surface-variant">
          API OccupaControl
        </p>
        <h3 class="text-xl font-bold mt-2 text-on-surface">
          ${apiOnline ? "🟢 Online" : "🔴 Offline"}
        </h3>
      </div>

      <div class="p-5 rounded-xl border border-outline-variant bg-surface">
        <p class="text-sm text-on-surface-variant">
          Banco de Dados MySQL
        </p>
        <h3 class="text-xl font-bold mt-2 text-on-surface">
          ${mysqlConectado ? "🟢 Conectado" : "🔴 Desconectado"}
        </h3>
      </div>

      <div class="p-5 rounded-xl border border-outline-variant bg-surface">
        <p class="text-sm text-on-surface-variant">
          Conexão Arduino
        </p>
        <h3 class="text-xl font-bold mt-2 text-on-surface">
          ${statusArduino}
        </h3>
        <p class="text-sm text-on-surface-variant mt-2">
          Porta: <span id="statusPortaArduino"></span>
        </p>
      </div>

      <div class="p-5 rounded-xl border border-outline-variant bg-surface">
        <p class="text-sm text-on-surface-variant">
          Última Leitura Registrada
        </p>
        <h3 class="text-base font-bold mt-2 text-on-surface">
          ${formatarData(dados.ultima_leitura?.data_hora)}
        </h3>
        <p class="text-sm text-on-surface-variant mt-2">
          Origem: <span id="statusOrigemLeitura"></span>
        </p>
      </div>

    </div>

    <div class="border-t border-outline-variant pt-4">
      <p class="text-sm text-on-surface-variant">
        Última mensagem recebida do Arduino:
        ${formatarData(arduino.ultima_mensagem)}
      </p>

      <p class="text-sm text-on-surface-variant mt-2">
        Última verificação do sistema:
        ${formatarData(dados.verificado_em)}
      </p>
    </div>
  `;

  document.getElementById("statusPortaArduino").textContent =
    arduino.porta ?? "Não configurada";

  document.getElementById("statusOrigemLeitura").textContent =
    dados.ultima_leitura?.origem ?? "Não disponível";
}

  renderizarAnaliseMensal(dados) {
    const painel = document.getElementById("painelAnaliseDados");

    if (!painel) return;

    const movimentacoes = dados.movimentacao_por_dia ?? [];

    // Identifica o dia com maior número de movimentações.
    const diaPico = movimentacoes.reduce((maior, atual) => {
      const totalAtual = atual.entradas + atual.saidas;
      const totalMaior = maior.entradas + maior.saidas;

      return totalAtual > totalMaior ? atual : maior;
    }, { dia: "-", entradas: 0, saidas: 0 });

    const totalPico = diaPico.entradas + diaPico.saidas;

    painel.innerHTML = `
      <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">

        <div class="p-5 rounded-xl border border-outline-variant bg-surface">
          <p class="text-sm text-on-surface-variant">Entradas no Mês</p>
          <h3 id="analiseEntradas" class="text-2xl font-bold mt-2 text-on-surface"></h3>
        </div>

        <div class="p-5 rounded-xl border border-outline-variant bg-surface">
          <p class="text-sm text-on-surface-variant">Saídas no Mês</p>
          <h3 id="analiseSaidas" class="text-2xl font-bold mt-2 text-on-surface"></h3>
        </div>

        <div class="p-5 rounded-xl border border-outline-variant bg-surface">
          <p class="text-sm text-on-surface-variant">Movimentações</p>
          <h3 id="analiseMovimentacoes" class="text-2xl font-bold mt-2 text-on-surface"></h3>
        </div>

        <div class="p-5 rounded-xl border border-outline-variant bg-surface">
          <p class="text-sm text-on-surface-variant">Dia de Maior Fluxo</p>
          <h3 id="analiseDiaPico" class="text-2xl font-bold mt-2 text-on-surface"></h3>
        </div>

      </div>

      <div class="p-5 rounded-xl border border-outline-variant bg-surface">
        <h3 class="text-lg font-bold text-on-surface mb-4">
          Movimentação por Dia do Mês
        </h3>
        <div class="relative h-80">
          <canvas id="graficoAnaliseMensal"></canvas>
        </div>
      </div>
    `;

    document.getElementById("analiseEntradas").textContent =
      dados.total_entradas ?? 0;

    document.getElementById("analiseSaidas").textContent =
      dados.total_saidas ?? 0;

    document.getElementById("analiseMovimentacoes").textContent =
      dados.total_movimentacoes ?? 0;

    document.getElementById("analiseDiaPico").textContent =
      totalPico > 0 ? `Dia ${diaPico.dia} (${totalPico})` : "Sem registros";

    // Destrói o gráfico anterior antes de criar outro.
    const graficoAnterior = Chart.getChart("graficoAnaliseMensal");

    if (graficoAnterior) {
      graficoAnterior.destroy();
    }

    new Chart(document.getElementById("graficoAnaliseMensal"), {
      type: "bar",
      data: {
        labels: movimentacoes.map(item => String(item.dia).padStart(2, "0")),
        datasets: [
          {
            label: "Entradas",
            data: movimentacoes.map(item => item.entradas),
            backgroundColor: "#22C55E",
          },
          {
            label: "Saídas",
            data: movimentacoes.map(item => item.saidas),
            backgroundColor: "#C27933",
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          y: {
            beginAtZero: true,
            ticks: {
              precision: 0,
            },
          },
        },
      },
    });
  }

  gerarRelatorioPDF(dados) {
    if (!window.jspdf?.jsPDF) {
      throw new Error("A biblioteca jsPDF não foi carregada.");
    }

    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF();

    const dias = dados.movimentacao_por_dia ?? [];

    const periodo = new Date(dados.periodo.inicio);

    const mesAno = periodo.toLocaleDateString("pt-BR", {
      month: "long",
      year: "numeric",
      timeZone: "America/Sao_Paulo",
    });

    const ambiente = dados.ambiente?.nome ?? "Ambiente";

    const totalEntradas = dados.total_entradas ?? 0;
    const totalSaidas = dados.total_saidas ?? 0;
    const totalMovimentacoes = dados.total_movimentacoes ?? 0;

    // Identifica os cinco dias com maior movimentação.
    const ranking = dias
      .map((item) => ({
        dia: item.dia,
        entradas: item.entradas,
        saidas: item.saidas,
        total: item.entradas + item.saidas,
      }))
      .filter((item) => item.total > 0)
      .sort((a, b) => b.total - a.total || a.dia - b.dia)
      .slice(0, 5);

    // Cabeçalho.
    pdf.setFillColor(50, 104, 0);
    pdf.rect(0, 0, 210, 35, "F");

    pdf.setTextColor(255, 255, 255);
    pdf.setFontSize(19);
    pdf.setFont("helvetica", "bold");
    pdf.text("OCCUPACONTROL", 15, 17);

    pdf.setFontSize(11);
    pdf.setFont("helvetica", "normal");
    pdf.text("Relatorio Mensal de Ocupacao", 15, 26);

    // Identificação.
    pdf.setTextColor(30, 30, 30);
    pdf.setFontSize(12);
    pdf.setFont("helvetica", "bold");
    pdf.text("Ambiente:", 15, 48);

    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(11);
    pdf.text(
      pdf.splitTextToSize(ambiente, 145),
      43,
      48
    );

    pdf.setFont("helvetica", "bold");
    pdf.text("Periodo:", 15, 62);

    pdf.setFont("helvetica", "normal");
    pdf.text(mesAno, 43, 62);

    // Indicadores mensais.
    const indicadores = [
      { titulo: "ENTRADAS", valor: totalEntradas },
      { titulo: "SAIDAS", valor: totalSaidas },
      { titulo: "MOVIMENTACOES", valor: totalMovimentacoes },
    ];

    indicadores.forEach((item, indice) => {
      const x = 15 + indice * 62;

      pdf.setFillColor(242, 247, 240);
      pdf.roundedRect(x, 73, 56, 27, 3, 3, "F");

      pdf.setTextColor(80, 95, 80);
      pdf.setFontSize(9);
      pdf.setFont("helvetica", "normal");
      pdf.text(item.titulo, x + 5, 82);

      pdf.setTextColor(35, 80, 20);
      pdf.setFontSize(18);
      pdf.setFont("helvetica", "bold");
      pdf.text(String(item.valor), x + 5, 94);
    });

    // Gráfico mensal.
    pdf.setTextColor(30, 30, 30);
    pdf.setFontSize(13);
    pdf.setFont("helvetica", "bold");
    pdf.text("Movimentacao diaria", 15, 115);


    // Cria um gráfico exclusivo para o PDF.
    // Não altera o gráfico exibido na página.

    if (typeof Chart === "undefined") {
      throw new Error("A biblioteca Chart.js não foi carregada.");
    }

    const canvasPDF = document.createElement("canvas");
    canvasPDF.width = 1200;
    canvasPDF.height = 520;

    // Fundo branco para impressão.
    const fundoBranco = {
      id: "fundoBrancoPDF",
      beforeDraw(chart) {
        const ctx = chart.ctx;

        ctx.save();
        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(
          0,
          0,
          chart.width,
          chart.height
        );
        ctx.restore();
      },
    };

    const graficoPDF = new Chart(canvasPDF, {
      type: "bar",
      data: {
        labels: dias.map(item =>
          String(item.dia).padStart(2, "0")
        ),
        datasets: [
          {
            label: "Entradas",
            data: dias.map(item => item.entradas),
            backgroundColor: "#22C55E",
          },
          {
            label: "Saídas",
            data: dias.map(item => item.saidas),
            backgroundColor: "#C27933",
          },
        ],
      },
      plugins: [fundoBranco],
      options: {
        responsive: false,
        animation: false,
        maintainAspectRatio: false,

        plugins: {
          legend: {
            labels: {
              color: "#222222",
              font: { size: 18 },
            },
          },
        },

        scales: {
          x: {
            ticks: {
              color: "#333333",
              font: { size: 14 },
              maxRotation: 0,
            },
            grid: {
              display: false,
            },
          },

          y: {
            beginAtZero: true,
            ticks: {
              color: "#333333",
              precision: 0,
              font: { size: 15 },
            },
            grid: {
              color: "#E5E7EB",
            },
          },
        },
      },
    });

    graficoPDF.update("none");

    const imagemGraficoPDF =
      canvasPDF.toDataURL("image/png");

    pdf.addImage(
      imagemGraficoPDF,
      "PNG",
      15,
      122,
      180,
      80
    );

    // Libera o gráfico temporário da memória.
    graficoPDF.destroy();


    // Ranking.
    pdf.setTextColor(30, 30, 30);
    pdf.setFontSize(13);
    pdf.setFont("helvetica", "bold");
    pdf.text("5 dias de maior movimentacao", 15, 217);

    pdf.setFontSize(10);
    pdf.setFont("helvetica", "normal");

    if (ranking.length === 0) {
      pdf.text("Nenhuma movimentacao registrada no periodo.", 15, 227);
    } else {
      ranking.forEach((item, indice) => {
        const texto =
          `${indice + 1}. Dia ${String(item.dia).padStart(2, "0")} - ` +
          `${item.total} movimentacoes ` +
          `(${item.entradas} entradas / ${item.saidas} saidas)`;

        pdf.text(texto, 15, 227 + indice * 8);
      });
    }

    // Rodapé.
    const emissao = new Date().toLocaleString("pt-BR");

    pdf.setDrawColor(210, 210, 210);
    pdf.line(15, 277, 195, 277);

    pdf.setFontSize(9);
    pdf.setTextColor(110, 110, 110);
    pdf.text(`Emitido em: ${emissao}`, 15, 284);
    pdf.text("OccupaControl - Sistema de Gestao de Ocupacao", 15, 290);

    // Nome do arquivo.
    const anoArquivo = periodo.toLocaleDateString("en-CA", {
      year: "numeric",
      timeZone: "America/Sao_Paulo",
    });

    const mesArquivo = periodo.toLocaleDateString("en-CA", {
      month: "2-digit",
      timeZone: "America/Sao_Paulo",
    });

    pdf.save(`OccupaControl_Relatorio_${anoArquivo}_${mesArquivo}.pdf`);
  }


}