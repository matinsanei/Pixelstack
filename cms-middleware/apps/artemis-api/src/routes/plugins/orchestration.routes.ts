import { Router } from 'express';
import { logger } from '../../config/logger.js';
import { logicInjector } from '../../codegen/logic-injector.js';
import { pluginRegistry } from '../../services/plugin-registry.service.js';

export const orchestrationRouter: Router = Router();

// POST /api/plugins/generate
orchestrationRouter.post('/generate', async (req, res) => {
  try {
    const { canvasState, projectId } = req.body;
    if (!canvasState || !projectId) {
      return res.status(400).json({ error: 'Missing required fields: canvasState, projectId' });
    }
    const code = await logicInjector.generateComponentWithLogic(canvasState, projectId);
    return res.json({ success: true, code });
  } catch (error: any) {
    logger.error({ error }, 'Failed to generate component');
    return res.status(500).json({ error: error.message });
  }
});

// POST /api/plugins/orchestration/analyze
orchestrationRouter.post('/orchestration/analyze', async (req, res) => {
  try {
    const { projectId, componentId, canvasState } = req.body;
    if (!projectId || !componentId || !canvasState) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    const { orchestrationEngine } = await import('../../services/orchestration-engine.service.js');

    const actionBindings: any[] = [];
    const stateBindings: any[] = [];
    if (canvasState.elements) {
      for (const element of canvasState.elements) {
        if (element.event_logic) actionBindings.push(...element.event_logic);
        if (element.state_bindings) stateBindings.push(...element.state_bindings);
      }
    }
    const pluginInstances = await pluginRegistry.listPluginInstances(projectId);

    const context = await orchestrationEngine.buildOrchestrationContext(
      projectId, componentId, pluginInstances, actionBindings, stateBindings
    );
    const report = orchestrationEngine.generateOrchestrationReport(context);
    return res.json({ success: true, context, report });
  } catch (error: any) {
    logger.error({ error }, 'Failed to analyze orchestration');
    return res.status(500).json({ error: error.message });
  }
});