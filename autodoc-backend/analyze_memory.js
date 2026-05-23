/**
 * Nebula Memory Analysis Engine — Directed Memory Graph (DMG) Execution Model
 * Simulates C++ memory as a graph of nodes and edges with support for 
 * Stack, Heap linkage, and Pointer-to-Pointer resolution.
 */

const Parser = require('tree-sitter');
const CPP = require('tree-sitter-cpp');
const fs = require('fs');

const parser = new Parser();
try {
  parser.setLanguage(CPP);
} catch (e) {
  console.error(JSON.stringify({ error: "Tree-sitter Initialization Failed" }));
  process.exit(1);
}

const inputArg = process.argv[2] || "";
let code = "";

if (fs.existsSync(inputArg)) {
  code = fs.readFileSync(inputArg, 'utf8');
} else {
  code = inputArg;
}

if (!code || code.trim() === "") {
  console.log(JSON.stringify({ stack: [], heap: [], references: [] }));
  process.exit(0);
}

const tree = parser.parse(code);
const root = tree.rootNode;

// Memory Model (The Directed Graph)
const nodes = new Map(); 
const edges = [];       
let addrCounter = 0x7FFEE100;
let heapCounter = 0x80001000;

const getNextAddr = (isHeap = false) => {
  const addr = `0x${(isHeap ? heapCounter : addrCounter).toString(16).toUpperCase()}`;
  if (isHeap) heapCounter += 16; else addrCounter += 4;
  return addr;
};

/**
 * Sequential Symbolic Execution
 */
function runSymbolicExecution(node) {
  if (!node) return;

  if (node.type === 'declaration') {
    const typeNode = node.childForFieldName('type');
    const declarator = node.childForFieldName('declarator');
    if (typeNode && declarator) {
      processDeclaration(typeNode.text, declarator);
    }
  }

  if (node.type === 'expression_statement') {
    const expr = node.firstChild;
    if (expr && expr.type === 'assignment_expression') {
      processAssignment(expr);
    }
  }

  for (let i = 0; i < node.childCount; i++) {
    runSymbolicExecution(node.child(i));
  }
}

function processDeclaration(type, declarator) {
  let current = declarator;
  let initValueNode = null;
  let isPointer = false;
  let pointerLevel = 0;

  if (current.type === 'init_declarator') {
    initValueNode = current.childForFieldName('value');
    current = current.childForFieldName('declarator');
  }

  while (current.type === 'pointer_declarator') {
    isPointer = true;
    pointerLevel++;
    current = current.childForFieldName('declarator');
  }

  const name = current.text;
  if (!name || name === 'main' || name === ';') return;

  const addr = getNextAddr();
  const nodeObj = {
    id: name,
    name,
    type: (pointerLevel > 1) ? `${type}${'*'.repeat(pointerLevel)}` : (isPointer ? `${type}*` : type),
    address: addr,
    value: initValueNode ? initValueNode.text : "uninitialized",
    isPointer,
    isHeap: false
  };

  nodes.set(name, nodeObj);
  
  if (initValueNode) {
    updateNodeValue(name, initValueNode.text);
  }
}

function processAssignment(expr) {
  const left = expr.childForFieldName('left');
  const right = expr.childForFieldName('right');
  if (!left || !right) return;

  const rightText = right.text;

  if (left.type === 'identifier') {
    updateNodeValue(left.text, rightText);
  }
  else if (left.type === 'field_expression') {
    const objName = left.childForFieldName('argument').text;
    const fieldName = left.childForFieldName('field').text;
    const compoundId = `${objName}->${fieldName}`;
    
    if (!nodes.has(compoundId)) {
        nodes.set(compoundId, {
            id: compoundId,
            name: compoundId,
            type: "field",
            address: getNextAddr(),
            value: "uninitialized",
            isField: true
        });
    }
    updateNodeValue(compoundId, rightText);
  }
  else if (left.type === 'pointer_expression') {
    const ptrName = left.lastNamedChild.text;
    const ptrNode = nodes.get(ptrName);
    if (ptrNode && ptrNode.pointerTarget) {
      updateNodeValue(ptrNode.pointerTarget, rightText);
    }
  }
}

function updateNodeValue(nodeId, newValue) {
  const node = nodes.get(nodeId);
  if (!node) return;

  node.value = newValue;

  // Link Resolution Logic
  if (newValue.startsWith('&')) {
    const target = newValue.substring(1).trim();
    node.pointerTarget = target;
    redirectEdge(nodeId, target);
  } 
  else if (newValue.includes('new ')) {
    const heapId = `Heap_${getNextAddr(true)}`;
    nodes.set(heapId, { 
      id: heapId, 
      name: `Object@${heapId.split('_')[1]}`, 
      type: "HeapObject", 
      address: heapId.split('_')[1], 
      value: newValue, 
      isHeap: true 
    });
    node.pointerTarget = heapId;
    redirectEdge(nodeId, heapId);
  }
  else if (nodes.has(newValue)) {
    // Pointer copy: p = b
    const sourceNode = nodes.get(newValue);
    if (sourceNode.pointerTarget) {
      node.pointerTarget = sourceNode.pointerTarget;
      redirectEdge(nodeId, sourceNode.pointerTarget);
    }
  }
  else {
    node.pointerTarget = null;
    removeEdge(nodeId);
  }
}

function redirectEdge(from, to) {
  const existing = edges.find(e => e.from === from);
  if (existing) existing.to = to;
  else edges.push({ from, to });
}

function removeEdge(from) {
  const idx = edges.findIndex(e => e.from === from);
  if (idx > -1) edges.splice(idx, 1);
}

try {
  runSymbolicExecution(root);
  
  const stack = Array.from(nodes.values()).filter(n => !n.isHeap && !n.isField);
  const heap = Array.from(nodes.values()).filter(n => n.isHeap || n.isField);
  const references = edges;

  process.stdout.write(JSON.stringify({ stack, heap, references }));
} catch (e) {
  process.stderr.write(e.message);
  console.log(JSON.stringify({ stack: [], heap: [], references: [], error: e.message }));
}
