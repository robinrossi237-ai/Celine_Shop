import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import dashboardRouter from "./dashboard";
import productsRouter from "./products";
import variantsRouter from "./variants";
import salesRouter from "./sales";
import customersRouter from "./customers";
import reportsRouter from "./reports";
import categoriesRouter from "./categories";
import uploadsRouter from "./uploads";
import inventoryRouter from "./inventory";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(dashboardRouter);
router.use(productsRouter);
router.use(variantsRouter);
router.use(salesRouter);
router.use(customersRouter);
router.use(reportsRouter);
router.use(categoriesRouter);
router.use(uploadsRouter);
router.use(inventoryRouter);

export default router;
