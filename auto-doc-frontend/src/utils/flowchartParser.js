/**
 * Nebula Compiler-Grade Logic Engine (N.C.L.E) v3.0
 * True AST-based Control Flow Graph (CFG) Generator
 * 
 * Architecture: Lexer -> Recursive Descent Parser -> CFG Generator -> Mermaid Renderer
 */

/**
 * 1. LEXER: Formal Tokenizer
 */
class Lexer {
  constructor(code) {
    this.code = code.replace(/\/\/.*/g, "").replace(/\/\*[\s\S]*?\*\//g, "");
    this.tokens = [];
    this.pos = 0;
    this.tokenize();
  }

  tokenize() {
    const regex = /\b(if|else|for|while|do|switch|case|default|break|continue|return)\b|\{|\}|\(|\)|;|\+\+|--|==|!=|<=|>=|&&|\|\||[a-zA-Z_]\w*|\d+|"([^"\\]|\\.)*"|'([^'\\]|\\.)*'|[+\-*/%=<>!&|^~]/g;
    let match;
    while ((match = regex.exec(this.code)) !== null) {
      this.tokens.push(match[0]);
    }
  }

  peek() { return this.tokens[this.pos]; }
  next() { return this.tokens[this.pos++]; }
  isEOF() { return this.pos >= this.tokens.length; }
}

/**
 * 2. PARSER: Recursive Descent (Formal Grammar)
 */
class Parser {
  constructor(lexer) {
    this.lexer = lexer;
  }

  parse() {
    return this.parseBlock();
  }

  parseBlock() {
    const statements = [];
    while (!this.lexer.isEOF() && this.lexer.peek() !== "}") {
      statements.push(this.parseStatement());
    }
    return { type: 'Block', statements };
  }

  parseStatement() {
    const token = this.lexer.peek();

    if (token === "{") {
      this.lexer.next();
      const block = this.parseBlock();
      if (this.lexer.peek() === "}") this.lexer.next();
      return block;
    }

    if (token === "if") {
      this.lexer.next();
      const condition = this.parseParens();
      const thenBranch = this.parseStatement();
      let elseBranch = null;
      if (this.lexer.peek() === "else") {
        this.lexer.next();
        elseBranch = this.parseStatement();
      }
      return { type: 'IfStatement', condition, thenBranch, elseBranch };
    }

    if (token === "while") {
      this.lexer.next();
      const condition = this.parseParens();
      const body = this.parseStatement();
      return { type: 'WhileLoop', condition, body };
    }

    if (token === "for") {
      this.lexer.next();
      const condition = this.parseParens();
      const body = this.parseStatement();
      return { type: 'ForLoop', condition, body };
    }

    if (token === "switch") {
      this.lexer.next();
      const discriminant = this.parseParens();
      const cases = [];
      if (this.lexer.peek() === "{") {
        this.lexer.next();
        while (this.lexer.peek() !== "}") {
          if (this.lexer.peek() === "case") {
            this.lexer.next();
            const value = this.lexer.next();
            if (this.lexer.peek() === ":") this.lexer.next();
            cases.push({ type: 'Case', value, body: this.parseBlockToNextCase() });
          } else if (this.lexer.peek() === "default") {
            this.lexer.next();
            if (this.lexer.peek() === ":") this.lexer.next();
            cases.push({ type: 'Default', body: this.parseBlockToNextCase() });
          } else {
            this.lexer.next(); // Skip unknown
          }
        }
        this.lexer.next();
      }
      return { type: 'SwitchStatement', discriminant, cases };
    }

    if (token === "return" || token === "break" || token === "continue") {
      const type = this.lexer.next();
      const expr = this.parseToSemicolon();
      return { type: 'ControlStatement', controlType: type, expression: expr };
    }

    // Default expression
    return { type: 'Expression', text: this.parseToSemicolon() };
  }

  parseParens() {
    if (this.lexer.peek() !== "(") return "";
    this.lexer.next();
    let depth = 1;
    let content = [];
    while (!this.lexer.isEOF() && depth > 0) {
      const t = this.lexer.next();
      if (t === "(") depth++;
      if (t === ")") depth--;
      if (depth > 0) content.push(t);
    }
    return content.join(" ");
  }

  parseToSemicolon() {
    let content = [];
    while (!this.lexer.isEOF() && this.lexer.peek() !== ";" && this.lexer.peek() !== "{" && this.lexer.peek() !== "}") {
      content.push(this.lexer.next());
    }
    if (this.lexer.peek() === ";") this.lexer.next();
    return content.join(" ");
  }

  parseBlockToNextCase() {
    const statements = [];
    while (!this.lexer.isEOF() && this.lexer.peek() !== "case" && this.lexer.peek() !== "default" && this.lexer.peek() !== "}") {
      statements.push(this.parseStatement());
    }
    return { type: 'Block', statements };
  }
}

/**
 * 3. CFG GENERATOR: AST -> Nodes/Edges
 */
class CFGGenerator {
  constructor(ast) {
    this.ast = ast;
    this.nodes = [{ id: 'Start', type: 'terminal', label: 'START' }];
    this.edges = [];
    this.idCounter = 0;
  }

  nextId() { return `n${++this.idCounter}`; }

  generate() {
    const lastNodeId = this.processNode(this.ast, 'Start');
    this.nodes.push({ id: 'End', type: 'terminal', label: 'END' });
    this.edges.push({ from: lastNodeId, to: 'End' });
    return { nodes: this.nodes, edges: this.edges };
  }

  processNode(node, entryId) {
    if (!node) return entryId;

    switch (node.type) {
      case 'Block': {
        let last = entryId;
        for (const stmt of node.statements) {
          last = this.processNode(stmt, last);
          if (node.type === 'ControlStatement' && (node.controlType === 'return' || node.controlType === 'break')) break;
        }
        return last;
      }

      case 'Expression': {
        const id = this.nextId();
        let type = 'process';
        if (node.text.includes("cout") || node.text.includes("cin")) type = 'io';
        this.nodes.push({ id, type, label: this.sanitize(node.text) });
        this.edges.push({ from: entryId, to: id });
        return id;
      }

      case 'IfStatement': {
        const condId = this.nextId();
        this.nodes.push({ id: condId, type: 'decision', label: this.sanitize(node.condition) });
        this.edges.push({ from: entryId, to: condId });

        const endId = this.nextId();
        this.nodes.push({ id: endId, type: 'join', label: '' });

        const thenLast = this.processNode(node.thenBranch, condId);
        this.edges.push({ from: thenLast, to: endId, label: 'True' });

        if (node.elseBranch) {
          const elseLast = this.processNode(node.elseBranch, condId);
          this.edges.push({ from: elseLast, to: endId, label: 'False' });
        } else {
          this.edges.push({ from: condId, to: endId, label: 'False' });
        }
        return endId;
      }

      case 'WhileLoop':
      case 'ForLoop': {
        const condId = this.nextId();
        this.nodes.push({ id: condId, type: 'decision', label: this.sanitize(node.condition) });
        this.edges.push({ from: entryId, to: condId });

        const bodyLast = this.processNode(node.body, condId);
        this.edges.push({ from: bodyLast, to: condId, label: 'Loop' });

        const endId = this.nextId();
        this.nodes.push({ id: endId, type: 'join', label: '' });
        this.edges.push({ from: condId, to: endId, label: 'Exit' });
        return endId;
      }

      case 'ControlStatement': {
        const id = this.nextId();
        this.nodes.push({ id, type: 'terminal', label: node.controlType.toUpperCase() });
        this.edges.push({ from: entryId, to: id });
        return id; // Terminating path
      }

      case 'SwitchStatement': {
        const discId = this.nextId();
        this.nodes.push({ id: discId, type: 'decision', label: `Switch: ${this.sanitize(node.discriminant)}` });
        this.edges.push({ from: entryId, to: discId });

        const endId = this.nextId();
        this.nodes.push({ id: endId, type: 'join', label: '' });

        node.cases.forEach(c => {
          const caseLast = this.processNode(c.body, discId);
          this.edges.push({ from: caseLast, to: endId, label: c.type === 'Case' ? `is ${c.value}` : 'Default' });
        });
        return endId;
      }

      default:
        return entryId;
    }
  }

  sanitize(text) {
    return text.replace(/[{}";[\]'()<>]/g, " ").replace(/\s+/g, " ").trim().substring(0, 40);
  }
}

/**
 * 4. PUBLIC API
 */
export const parseCppToMermaid = (code) => {
  if (!code || code.trim() === "") return "graph TD\n  Start([Start]) --> End([End])";

  try {
    const lexer = new Lexer(code);
    const parser = new Parser(lexer);
    const ast = parser.parse();
    const generator = new CFGGenerator(ast);
    const { nodes, edges } = generator.generate();

    let mermaid = "graph TD\n";
    nodes.forEach(n => {
      let s = "[", e = "]";
      if (n.type === 'terminal') { s = "(["; e = "])"; }
      if (n.type === 'decision') { s = "{"; e = "}"; }
      if (n.type === 'io') { s = "[/"; e = "/]"; }
      if (n.type === 'join') { s = "(("; e = "))"; }
      mermaid += `  ${n.id}${s}"${n.label || " "}"${e}\n`;
    });
    edges.forEach(e => {
      const l = e.label ? `|${e.label}| ` : "";
      mermaid += `  ${e.from} --> ${l}${e.to}\n`;
    });
    mermaid += `
    classDef default fill:#0d0d0f,stroke:#00f3ff,color:#fff,stroke-width:1px
    classDef terminal fill:#1a1a1f,stroke:#9d00ff,color:#fff,stroke-width:2px
    classDef decision fill:#1a1a1f,stroke:#00f3ff,color:#fff,stroke-width:1px
    classDef join fill:#0d0d0f,stroke:#00f3ff,color:#00f3ff,stroke-width:1px
    class Start,End terminal
    `;
    return mermaid;
  } catch (e) {
    console.error("N.C.L.E Engine Error:", e);
    return "graph TD\n  Error{Analysis Failed} --> Fix[Check Syntax]";
  }
};
