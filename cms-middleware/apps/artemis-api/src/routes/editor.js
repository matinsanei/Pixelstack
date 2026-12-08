/**
 * Code Editor API Routes
 * Manages Monaco editor operations using @artemis/editor package
 */

import express from 'express';
import { MonacoEditor } from '../lib/editor/components/MonacoEditor.tsx';
import { MultiFileEditor } from '../lib/editor/components/MultiFileEditor.tsx';
import { DiffEditor } from '../lib/editor/components/DiffEditor.tsx';
import editorUtils from '../lib/editor/utils/editorUtils.ts';

/** @type {express.Router} */
const router = express.Router();

// In-memory editor sessions
const editorSessions = new Map();
const multiFileEditors = new Map();

/**
 * Create new editor session
 * POST /api/editor/create
 */
router.post('/create', async (req, res) => {
  try {
    const { 
      language = 'typescript',
      theme = 'vs-dark',
      options = {} 
    } = req.body;
    
    const sessionId = `editor-${Date.now()}`;
    
    const editor = new MonacoEditor({
      language,
      theme,
      ...options
    });

    editorSessions.set(sessionId, {
      editor,
      language,
      theme,
      createdAt: new Date().toISOString()
    });

    res.json({
      success: true,
      data: {
        sessionId,
        language,
        theme,
        supportedLanguages: editorUtils.getSupportedLanguages(),
        createdAt: new Date().toISOString()
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Set editor content
 * POST /api/editor/:sessionId/content
 */
router.post('/:sessionId/content', async (req, res) => {
  try {
    const { sessionId } = req.params;
    const { content, language } = req.body;

    const session = editorSessions.get(sessionId);
    if (!session) {
      return res.status(404).json({
        success: false,
        error: 'Editor session not found'
      });
    }

    session.editor.setValue(content);
    
    if (language && language !== session.language) {
      session.editor.setLanguage(language);
      session.language = language;
    }

    res.json({
      success: true,
      data: {
        sessionId,
        contentLength: content.length,
        language: session.language,
        updatedAt: new Date().toISOString()
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Get editor content
 * GET /api/editor/:sessionId/content
 */
router.get('/:sessionId/content', async (req, res) => {
  try {
    const { sessionId } = req.params;

    const session = editorSessions.get(sessionId);
    if (!session) {
      return res.status(404).json({
        success: false,
        error: 'Editor session not found'
      });
    }

    const content = session.editor.getValue();

    res.json({
      success: true,
      data: {
        sessionId,
        content,
        language: session.language,
        lineCount: content.split('\n').length,
        characterCount: content.length
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Format code
 * POST /api/editor/:sessionId/format
 */
router.post('/:sessionId/format', async (req, res) => {
  try {
    const { sessionId } = req.params;
    const { options = {} } = req.body;

    const session = editorSessions.get(sessionId);
    if (!session) {
      return res.status(404).json({
        success: false,
        error: 'Editor session not found'
      });
    }

    const content = session.editor.getValue();
    const formatted = await editorUtils.formatCode(content, session.language, options);
    
    session.editor.setValue(formatted);

    res.json({
      success: true,
      data: {
        sessionId,
        formatted: true,
        language: session.language,
        formattedAt: new Date().toISOString()
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Validate code
 * POST /api/editor/:sessionId/validate
 */
router.post('/:sessionId/validate', async (req, res) => {
  try {
    const { sessionId } = req.params;

    const session = editorSessions.get(sessionId);
    if (!session) {
      return res.status(404).json({
        success: false,
        error: 'Editor session not found'
      });
    }

    const content = session.editor.getValue();
    const diagnostics = await editorUtils.validateCode(content, session.language);

    res.json({
      success: true,
      data: {
        sessionId,
        valid: diagnostics.length === 0,
        diagnostics,
        language: session.language
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Create multi-file editor
 * POST /api/editor/multi/create
 */
router.post('/multi/create', async (req, res) => {
  try {
    const { files = [], options = {} } = req.body;
    
    const editorId = `multi-${Date.now()}`;
    
    const editor = new MultiFileEditor({
      files,
      ...options
    });

    multiFileEditors.set(editorId, {
      editor,
      files: files.map(f => f.path),
      createdAt: new Date().toISOString()
    });

    res.json({
      success: true,
      data: {
        editorId,
        fileCount: files.length,
        files: files.map(f => f.path),
        createdAt: new Date().toISOString()
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Add file to multi-file editor
 * POST /api/editor/multi/:editorId/file
 */
router.post('/multi/:editorId/file', async (req, res) => {
  try {
    const { editorId } = req.params;
    const { path, content, language } = req.body;

    const session = multiFileEditors.get(editorId);
    if (!session) {
      return res.status(404).json({
        success: false,
        error: 'Multi-file editor not found'
      });
    }

    session.editor.addFile({
      path,
      content,
      language
    });

    session.files.push(path);

    res.json({
      success: true,
      data: {
        editorId,
        path,
        fileCount: session.files.length,
        addedAt: new Date().toISOString()
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Get file from multi-file editor
 * GET /api/editor/multi/:editorId/file
 */
router.get('/multi/:editorId/file', async (req, res) => {
  try {
    const { editorId } = req.params;
    const { path } = req.query;

    const session = multiFileEditors.get(editorId);
    if (!session) {
      return res.status(404).json({
        success: false,
        error: 'Multi-file editor not found'
      });
    }

    const file = session.editor.getFile(path);
    
    if (!file) {
      return res.status(404).json({
        success: false,
        error: 'File not found'
      });
    }

    res.json({
      success: true,
      data: {
        editorId,
        file: {
          path: file.path,
          content: file.content,
          language: file.language
        }
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Create diff editor for comparing files
 * POST /api/editor/diff
 */
router.post('/diff', async (req, res) => {
  try {
    const { 
      original,
      modified,
      language = 'typescript',
      options = {}
    } = req.body;

    const diffId = `diff-${Date.now()}`;
    
    const diffEditor = new DiffEditor({
      original,
      modified,
      language,
      ...options
    });

    const changes = diffEditor.getChanges();

    res.json({
      success: true,
      data: {
        diffId,
        changes,
        additions: changes.filter(c => c.type === 'insert').length,
        deletions: changes.filter(c => c.type === 'delete').length,
        modifications: changes.filter(c => c.type === 'replace').length,
        language,
        createdAt: new Date().toISOString()
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Get supported languages
 * GET /api/editor/languages
 */
router.get('/languages', (req, res) => {
  try {
    const languages = editorUtils.getSupportedLanguages();

    res.json({
      success: true,
      data: {
        languages,
        total: languages.length
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Delete editor session
 * DELETE /api/editor/:sessionId
 */
router.delete('/:sessionId', (req, res) => {
  try {
    const { sessionId } = req.params;

    if (editorSessions.has(sessionId)) {
      const session = editorSessions.get(sessionId);
      session.editor.dispose?.();
      editorSessions.delete(sessionId);
    } else if (multiFileEditors.has(sessionId)) {
      const session = multiFileEditors.get(sessionId);
      session.editor.dispose?.();
      multiFileEditors.delete(sessionId);
    } else {
      return res.status(404).json({
        success: false,
        error: 'Editor session not found'
      });
    }

    res.json({
      success: true,
      message: 'Editor session deleted',
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * List all editor sessions
 * GET /api/editor/list
 */
router.get('/list', (req, res) => {
  try {
    const sessions = [
      ...Array.from(editorSessions.entries()).map(([id, session]) => ({
        id,
        type: 'single',
        language: session.language,
        theme: session.theme,
        createdAt: session.createdAt
      })),
      ...Array.from(multiFileEditors.entries()).map(([id, session]) => ({
        id,
        type: 'multi',
        fileCount: session.files.length,
        files: session.files,
        createdAt: session.createdAt
      }))
    ];

    res.json({
      success: true,
      data: {
        sessions,
        total: sessions.length
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

export default router;
