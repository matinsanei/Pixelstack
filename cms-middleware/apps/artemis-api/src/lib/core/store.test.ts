import { describe, it, expect, beforeEach } from 'vitest';
import { useStore } from './store';
import { generateId } from './utils/id';
import { ElementType, type DivElement, type ElementId } from './types';

function createTestDiv(id?: ElementId): DivElement {
  return {
    id: id || generateId('div'),
    type: ElementType.DIV,
    transform: { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1, skewX: 0, skewY: 0 },
    styles: {},
    metadata: { createdAt: Date.now(), updatedAt: Date.now(), locked: false, visible: true, collapsed: false },
    children: [],
  };
}

describe('Store - Element CRUD', () => {
  beforeEach(() => {
    // Clear store before each test
    const elementIds = Object.keys(useStore.getState().elements);
    elementIds.forEach(id => useStore.getState().deleteElement(id as ElementId));
    useStore.getState().clearSelection();
  });

  it('should add element to store', () => {
    const element = createTestDiv();
    
    useStore.getState().addElement(element);
    const store = useStore.getState();
    
    expect(Object.keys(store.elements)).toHaveLength(1);
    expect(store.elements[element.id]).toBeDefined();
    expect(store.elements[element.id].type).toBe(ElementType.DIV);
  });

  it('should update element properties', () => {
    const element = createTestDiv();
    
    useStore.getState().addElement(element);
    useStore.getState().updateElement(element.id, {
      transform: { ...element.transform, x: 100, y: 50 },
    });
    
    const store = useStore.getState();
    expect(store.elements[element.id].transform.x).toBe(100);
    expect(store.elements[element.id].transform.y).toBe(50);
  });

  it('should delete element from store', () => {
    const element = createTestDiv();
    
    useStore.getState().addElement(element);
    expect(Object.keys(useStore.getState().elements)).toHaveLength(1);
    
    useStore.getState().deleteElement(element.id);
    expect(Object.keys(useStore.getState().elements)).toHaveLength(0);
    expect(useStore.getState().elements[element.id]).toBeUndefined();
  });
});

describe('Store - Selection', () => {
  beforeEach(() => {
    const elementIds = Object.keys(useStore.getState().elements);
    elementIds.forEach(id => useStore.getState().deleteElement(id as ElementId));
    useStore.getState().clearSelection();
  });

  it('should select element', () => {
    const id = generateId('div');
    
    useStore.getState().selectElement(id);
    const store = useStore.getState();
    
    expect(store.selectedElementIds).toContain(id);
    expect(store.selectedElementIds).toHaveLength(1);
  });

  it('should select multiple elements', () => {
    const id1 = generateId('div');
    const id2 = generateId('div');
    
    useStore.getState().selectElement(id1);
    expect(useStore.getState().selectedElementIds).toContain(id1);
    
    useStore.getState().selectElement(id2, true); // addToSelection = true
    const store = useStore.getState();
    expect(store.selectedElementIds).toContain(id1);
    expect(store.selectedElementIds).toContain(id2);
    expect(store.selectedElementIds).toHaveLength(2);
  });

  it('should replace selection when addToSelection is false', () => {
    const id1 = generateId('div');
    const id2 = generateId('div');
    
    useStore.getState().selectElement(id1);
    expect(useStore.getState().selectedElementIds).toContain(id1);
    
    useStore.getState().selectElement(id2, false); // Replace selection
    const store = useStore.getState();
    expect(store.selectedElementIds).not.toContain(id1);
    expect(store.selectedElementIds).toContain(id2);
    expect(store.selectedElementIds).toHaveLength(1);
  });

  it('should clear all selections', () => {
    const id1 = generateId('div');
    const id2 = generateId('div');
    
    useStore.getState().selectElement(id1);
    useStore.getState().selectElement(id2, true);
    expect(useStore.getState().selectedElementIds).toHaveLength(2);
    
    useStore.getState().clearSelection();
    expect(useStore.getState().selectedElementIds).toHaveLength(0);
  });

  it('should select all elements', () => {
    const element1 = createTestDiv();
    const element2 = createTestDiv();
    const element3 = createTestDiv();
    
    useStore.getState().addElement(element1);
    useStore.getState().addElement(element2);
    useStore.getState().addElement(element3);
    
    useStore.getState().selectAll();
    const store = useStore.getState();
    expect(store.selectedElementIds).toHaveLength(3);
    expect(store.selectedElementIds).toContain(element1.id);
    expect(store.selectedElementIds).toContain(element2.id);
    expect(store.selectedElementIds).toContain(element3.id);
  });
});

describe('Store - History', () => {
  beforeEach(() => {
    const elementIds = Object.keys(useStore.getState().elements);
    elementIds.forEach(id => useStore.getState().deleteElement(id as ElementId));
    useStore.getState().clearSelection();
  });

  it('should have history methods available', () => {
    const store = useStore.getState();
    
    expect(typeof store.canUndo).toBe('function');
    expect(typeof store.canRedo).toBe('function');
    expect(typeof store.undo).toBe('function');
    expect(typeof store.redo).toBe('function');
  });

  it('should not allow undo when history is empty', () => {
    expect(useStore.getState().canUndo()).toBe(false);
  });

  it('should not allow redo when no undo performed', () => {
    expect(useStore.getState().canRedo()).toBe(false);
  });
});
