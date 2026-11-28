import { Router } from "express";

import {
  buscarDashboardAmbienteController,
  buscarOcupacaoPublicaController,
  listarAmbientesPublicosController,
  buscarDashboardSemanalController,
  buscarDashboardMensalController,
} from "../controllers/dashboard.controller.js";

import { exigirAutenticacao } from "../middlewares/autenticacao.middleware.js";

const router = Router();


router.get(
  "/publico/ambientes",
  listarAmbientesPublicosController
);


router.get(
  "/publico/ambiente/:idAmbiente",
  buscarOcupacaoPublicaController
);

router.get(
  "/ambiente/:idAmbiente",
  exigirAutenticacao,
  buscarDashboardAmbienteController
);


router.get(
  "/semanal/ambiente/:idAmbiente",
  exigirAutenticacao,
  buscarDashboardSemanalController
);


router.get(
  "/mensal/ambiente/:idAmbiente",
  exigirAutenticacao,
  buscarDashboardMensalController
);

export default router;
