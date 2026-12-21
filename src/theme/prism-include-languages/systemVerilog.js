function installSystemVerilog(Prism) {
  const verilog = Prism.languages.verilog;
  if (!verilog) return;

  if (!verilog['system-task']) {
    Prism.languages.insertBefore('verilog', 'kernel-function', {
      'preprocessor-directive': {
        pattern: /(^\s*)`(?:begin_keywords|celldefine|default_nettype|define|else|elsif|end_keywords|endcelldefine|endif|ifdef|ifndef|include|line|nounconnected_drive|pragma|resetall|timescale|unconnected_drive)\b[^\r\n]*/m,
        lookbehind: true,
        alias: 'property',
        inside: {
          directive: {
            pattern: /^`\w+/,
            alias: 'keyword',
          },
          string: /"(?:\\.|[^"\\\r\n])*"/,
          number: /\b\d+(?:\.\d+)?(?:fs|ps|ns|us|ms|s)\b/i,
        },
      },
      macro: {
        pattern: /`[A-Za-z_]\w*/,
        alias: 'constant',
      },
      'system-task': {
        pattern: /\$[A-Za-z_]\w*/,
        alias: 'function',
      },
      'time-literal': {
        pattern: /\b(?:\d+(?:\.\d*)?|\.\d+)(?:fs|ps|ns|us|ms|s)\b/i,
        alias: 'number',
      },
    });

    Prism.languages.insertBefore('verilog', 'number', {
      'sva-delay': {
        pattern: /##\s*(?:\[\s*(?:\d+|\$)?\s*(?::\s*(?:\d+|\$)?\s*)?\]|\d+|\$)/,
        greedy: true,
        alias: 'operator',
      },
      'sva-implication': {
        pattern: /\|->|\|=>|#-#|#=#/,
        alias: 'operator',
      },
      'sva-repetition': {
        pattern: /\[(?:\*|=|->)\s*(?:\d+\s*(?::\s*(?:\d+|\$))?)?\s*\]/,
        greedy: true,
        alias: 'operator',
      },
    });
  }

  for (const alias of ['systemverilog', 'system-verilog', 'sv', 'sva', 'hdl', 'v']) {
    Prism.languages[alias] = Prism.languages.verilog;
  }
}

module.exports = {installSystemVerilog};
