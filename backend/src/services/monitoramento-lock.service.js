let manutencaoEmAndamento = true;

// O sistema começa bloqueado até a
// recuperação administrativa ser confirmada.
export function iniciarManutencaoMonitoramento() {
  if (manutencaoEmAndamento) {
    return false;
  }

  manutencaoEmAndamento = true;
  return true;
}

export function finalizarManutencaoMonitoramento() {
  manutencaoEmAndamento = false;
}

export function monitoramentoEmManutencao() {
  return manutencaoEmAndamento;
}