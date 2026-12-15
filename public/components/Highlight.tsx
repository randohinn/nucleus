import * as React from 'react';
import * as ReactDOM from 'react-dom';
import hljs from 'highlight.js/lib/core';
import bashLanguage from 'highlight.js/lib/languages/bash';
import javascriptLanguage from 'highlight.js/lib/languages/javascript';

export default class Highlight extends React.PureComponent<{
  className: string;
}, null> {
  componentDidMount() {
    this.highlightCode();
  }

  componentDidUpdate() {
    this.highlightCode();
  }

  highlightCode() {
    const domNode = ReactDOM.findDOMNode(this) as Element;
    const nodes = domNode.querySelectorAll('pre code');

    hljs.registerLanguage('javascript', javascriptLanguage);
    hljs.registerLanguage('bash', bashLanguage);

    let i;
    for (i = 0; i < nodes.length; i += 1) {
      hljs.highlightElement(nodes[i] as HTMLElement);
    }
  }

  render() {
    const { children, className } = this.props;
    return (
      <pre>
        <code className={className}>
          {children}
        </code>
      </pre>
    );
  }
}
