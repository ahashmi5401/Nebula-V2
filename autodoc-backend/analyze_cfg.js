/**
 * Nebula Compiler-Grade CFG Generator — Stability Patch
 * Uses Tree-sitter for TRUE C++ AST Analysis
 */

const Parser = require('tree-sitter');
const CPP = require('tree-sitter-cpp');
const fs = require('fs');

const parser = new Parser();
try {
  parser.setLanguage(CPP);
} catch (e) {
  console.log("graph TD\n  Error[Tree-sitter Initialization Failed] --> Suggest[Check native bindings]");
  process.exit(0);
}

// Support reading from file path (safer) or direct string
const inputArg = process.argv[2] || "";
let code = "";

if (fs.existsSync(inputArg)) {
  code = fs.readFileSync(inputArg, 'utf8');
} else {
  code = inputArg;
}

if (!code || code.trim() === "") {
  console.log("graph TD\n  Start([Start]) --> End([End])");
  process.exit(0);
}

let tree;
try {
  tree = parser.parse(code);
} catch (e) {
  console.log("graph TD\n  Error[AST Parsing Failed] --> Suggest[Check C++ Syntax]");
  process.exit(0);
}

const root = tree.rootNode;
const nodes = [{ id: 'Start', type: 'entry', label: 'START' }];
const edges = [];
let idCounter = 0;

const nextId = () => `n${++idCounter}`;

function traverse(node, entryId) {
  if (!node) return entryId;

  switch (node.type) {
    case 'compound_statement': {
      let last = entryId;
      for (let i = 0; i < node.childCount; i++) {
        last = traverse(node.child(i), last);
      }
      return last;
    }

    case 'expression_statement': {
      const id = nextId();
      let label = node.text.replace(/;/g, "").trim();
      if (label.length > 50) label = label.substring(0, 47) + "...";
      nodes.push({ id, type: 'block', label: sanitizeLabel(label) });
      edges.push({ from: entryId, to: id });
      return id;
    }

    case 'if_statement': {
      const condNode = node.childForFieldName('condition');
      const thenNode = node.childForFieldName('consequence');
      const elseNode = node.childForFieldName('alternative');

      const condId = nextId();
      nodes.push({ 
        id: condId, 
        type: 'decision', 
        label: condNode ? sanitizeLabel(condNode.text.replace(/[()]/g, "")) : "if (?)"
      });
      edges.push({ from: entryId, to: condId });

      const endId = nextId();
      nodes.push({ id: endId, type: 'join', label: '' });

      const thenLast = traverse(thenNode, condId);
      edges.push({ from: thenLast, to: endId, condition: 'True' });

      if (elseNode) {
        const elseLast = traverse(elseNode, condId);
        edges.push({ from: elseLast, to: endId, condition: 'False' });
      } else {
        edges.push({ from: condId, to: endId, condition: 'False' });
      }
      return endId;
    }

    case 'while_statement': {
      const condNode = node.childForFieldName('condition');
      const bodyNode = node.childForFieldName('body');

      const condId = nextId();
      nodes.push({ 
        id: condId, 
        type: 'loop', 
        label: condNode ? sanitizeLabel(condNode.text.replace(/[()]/g, "")) : "while (?)"
      });
      edges.push({ from: entryId, to: condId });

      const bodyLast = traverse(bodyNode, condId);
      edges.push({ from: bodyLast, to: condId, condition: 'Loop' });

      const endId = nextId();
      nodes.push({ id: endId, type: 'join', label: '' });
      edges.push({ from: condId, to: endId, condition: 'Exit' });
      return endId;
    }

    case 'for_statement': {
      const condId = nextId();
      nodes.push({ id: condId, type: 'loop', label: "for loop" });
      edges.push({ from: entryId, to: condId });

      const bodyNode = node.childForFieldName('body');
      const bodyLast = traverse(bodyNode, condId);
      edges.push({ from: bodyLast, to: condId, condition: 'Loop' });

      const endId = nextId();
      nodes.push({ id: endId, type: 'join', label: '' });
      edges.push({ from: condId, to: endId, condition: 'Exit' });
      return endId;
    }

    case 'return_statement': {
      const id = nextId();
      nodes.push({ id, type: 'exit', label: 'RETURN' });
      edges.push({ from: entryId, to: id });
      return id;
    }

    case 'function_definition': {
      const body = node.childForFieldName('body');
      return traverse(body, entryId);
    }

    default:
      if (node.childCount > 0) {
        let last = entryId;
        for (let i = 0; i < node.childCount; i++) {
          last = traverse(node.child(i), last);
        }
        return last;
      }
      return entryId;
  }
}

function sanitizeLabel(text) {
  return text.replace(/[{}";[\]'()<>]/g, " ").replace(/\s+/g, " ").trim();
}

try {
  const finalNode = traverse(root, 'Start');
  nodes.push({ id: 'End', type: 'exit', label: 'END' });
  edges.push({ from: finalNode, to: 'End' });

  let mermaid = "graph TD\n";
  nodes.forEach(n => {
    let s = "[", e = "]";
    if (n.type === 'entry' || n.type === 'exit') { s = "(["; e = "])"; }
    if (n.type === 'decision' || n.type === 'loop') { s = "{"; e = "}"; }
    if (n.type === 'join') { s = "(("; e = "))"; }
    mermaid += `  ${n.id}${s}"${n.label || " "}"${e}\n`;
  });
  edges.forEach(e => {
    const l = e.condition ? `|${e.condition}| ` : "";
    mermaid += `  ${e.from} --> ${l}${e.to}\n`;
  });
  mermaid += `
classDef default fill:#0d0d0f,stroke:#00f3ff,color:#fff,stroke-width:1px
classDef entry fill:#1a1a1f,stroke:#9d00ff,color:#fff,stroke-width:2px
classDef exit fill:#1a1a1f,stroke:#ff6666,color:#fff,stroke-width:2px
classDef decision fill:#1a1a1f,stroke:#00f3ff,color:#fff,stroke-width:1px
classDef join fill:#0d0d0f,stroke:#00f3ff,color:#00f3ff,stroke-width:1px
class Start entry
class End exit
  `;
  console.log(mermaid);
} catch (e) {
  console.log("graph TD\n  Error[Graph Generation Failed] --> Suggest[Check AST Depth]");
}
