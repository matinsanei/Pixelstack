import { Router } from 'express';
import { registryRouter } from './registry.routes.js';
import { loadingRouter } from './loading.routes.js';
import { installationRouter } from './installation.routes.js';
import { bindingRouter } from './binding.routes.js';
import { orchestrationRouter } from './orchestration.routes.js';
import { miscRouter } from './misc.routes.js';
import { instanceControlRouter } from './instance-control.routes.js';
import { abTestingRouter } from './ab-testing.routes.js';
import { monitoringRouter } from './monitoring.routes.js';

export const pluginRouter: Router = Router();

// Mount all sub-routers
pluginRouter.use(registryRouter);
pluginRouter.use(loadingRouter);
pluginRouter.use(installationRouter);
pluginRouter.use(bindingRouter);
pluginRouter.use(orchestrationRouter);
pluginRouter.use(miscRouter);
pluginRouter.use(instanceControlRouter);
pluginRouter.use(abTestingRouter);
pluginRouter.use(monitoringRouter);