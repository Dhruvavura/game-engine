// Part 9: Storytelling, Branching Dialogue, World Flags & Event-Driven Cinematics
export class StorySystem {
  constructor() {
    this.flags = {};
    this.inventory = [];
    this.dialogues = new Map();
    this.activeDialogue = null; // { treeId, nodeId }
    this.eventHandlers = new Map();
  }

  on(event, fn) {
    if (!this.eventHandlers.has(event)) this.eventHandlers.set(event, []);
    this.eventHandlers.get(event).push(fn);
  }

  emit(event, payload) {
    const list = this.eventHandlers.get(event);
    if (list) for (const fn of list) fn(payload);
  }

  setFlag(key, value = true) {
    this.flags[key] = value;
    this.emit('flag_changed', { key, value });
  }

  giveItem(itemId) {
    if (!this.inventory.includes(itemId)) {
      this.inventory.push(itemId);
      this.emit('item_acquired', { itemId });
    }
  }

  registerDialogue(treeId, nodes) {
    this.dialogues.set(treeId, nodes);
  }

  startDialogue(treeId, startNode = 'start') {
    const tree = this.dialogues.get(treeId);
    if (!tree || !tree[startNode]) return null;
    this.activeDialogue = { treeId, nodeId: startNode };
    return this.getCurrentNode();
  }

  getCurrentNode() {
    if (!this.activeDialogue) return null;
    const tree = this.dialogues.get(this.activeDialogue.treeId);
    const node = tree?.[this.activeDialogue.nodeId];
    if (!node) return null;
    const choices = (node.choices || []).filter(c => !c.condition || c.condition(this.flags, this.inventory));
    return { speaker: node.speaker, text: node.text, choices };
  }

  choose(choiceIndex) {
    const node = this.getCurrentNode();
    if (!node) return null;
    const choice = node.choices[choiceIndex];
    if (!choice) return null;

    if (choice.setsFlag) {
      for (const [k, v] of Object.entries(choice.setsFlag)) this.setFlag(k, v);
    }
    if (choice.givesItem) this.giveItem(choice.givesItem);
    if (choice.triggersEvent) this.emit(choice.triggersEvent.name, choice.triggersEvent.payload || {});

    if (choice.next && choice.next !== 'END') {
      this.activeDialogue.nodeId = choice.next;
      return this.getCurrentNode();
    }
    this.activeDialogue = null;
    this.emit('dialogue_ended', {});
    return null;
  }

  // Reusable event-driven cinematic cue (e.g. Boss Intro, Puzzle Illumination)
  triggerSequence(steps, context) {
    for (const step of steps) {
      if (step.type === 'lighting_ambient' && context.lighting) {
        context.lighting.setTargetAmbient(step.r, step.g, step.b, step.alpha);
      } else if (step.type === 'enable_light' && context.lighting) {
        context.lighting.setLightEnabled(step.lightId, step.enabled);
      } else if (step.type === 'camera_focus' && context.camera) {
        context.camera.focusOn(step.x, step.y, step.zoom || 1.15, step.duration || 2.0);
      } else if (step.type === 'camera_shake' && context.camera) {
        context.camera.addTrauma(step.amount || 6, 1.0);
      } else if (step.type === 'audio' && context.audio) {
        context.audio.play(step.sound);
      }
    }
  }
}
