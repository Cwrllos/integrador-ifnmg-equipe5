import { Router } from "express";
import {
  criarAmbiente,
  listarAmbientes,
  buscarAmbientePorId,
  atualizarAmbiente,
  deletarAmbiente,
  obterAmbienteMonitorado,
  consultarEstadoMonitoramento,
  recuperarMonitoramento,
  ativarMonitoramento,
} from "../controllers/ambiente.controller.js";

import { exigirAutenticacao } from "../middlewares/autenticacao.middleware.js";

const router = Router();


router.use(exigirAutenticacao);
router.get("/monitoramento/atual", obterAmbienteMonitorado);
router.get("/monitoramento/estado", consultarEstadoMonitoramento);
router.post("/monitoramento/recuperar", recuperarMonitoramento);
router.post("/", criarAmbiente);
router.get("/", listarAmbientes);
router.post("/:id/ativar-monitoramento", ativarMonitoramento);
router.get("/:id", buscarAmbientePorId);
router.put("/:id", atualizarAmbiente);

router.delete("/:id", deletarAmbiente);

export default router;
