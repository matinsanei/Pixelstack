// This file does not need "use client" and can be used anywhere.
import { ReactElement } from 'react';
import parse from 'html-react-parser';

// A base type for the JSON content
interface Mark {
  type: 'bold' | 'italic' | 'underline' | 'strike' | 'code' | 'link';
  attrs?: {
    href?: string;
    target?: string;
  };
}

interface Attrs {
  level?: number; // For heading
  src?: string; // For image
  alt?: string; // For image
  title?: string; // For image
}

interface RichTextNode {
  type: string;
  text?: string;
  marks?: Mark[];
  attrs?: Attrs;
  content?: RichTextNode[];
}

export const convertSaleorJsonToHtml = (jsonContent: RichTextNode | null): string => {
  if (!jsonContent || typeof jsonContent !== 'object' || !jsonContent.content) {
    return '';
  }

  const htmlParts: string[] = [];

  const processMarks = (textNode: RichTextNode): string => {
    let text = textNode.text || '';
    if (textNode.marks) {
      textNode.marks.forEach(mark => {
        switch (mark.type) {
          case 'bold':
            text = `<strong>${text}</strong>`;
            break;
          case 'italic':
            text = `<em>${text}</em>`;
            break;
          case 'underline':
            text = `<u>${text}</u>`;
            break;
          case 'strike':
            text = `<s>${text}</s>`;
            break;
          case 'code':
            text = `<code>${text}</code>`;
            break;
          case 'link':
            text = `<a href="${mark.attrs?.href || ''}"${mark.attrs?.target ? ` target="${mark.attrs.target}"` : ''}>${text}</a>`;
            break;
          default:
            break;
        }
      });
    }
    return text;
  };

  const processNode = (node: RichTextNode): string => {
    let contentHtml = '';
    if (node.content) {
      node.content.forEach(childNode => {
        if (childNode.type === 'text') {
          contentHtml += processMarks(childNode);
        } else {
          contentHtml += processNode(childNode);
        }
      });
    }

    switch (node.type) {
      case 'doc':
        return contentHtml;
      case 'paragraph':
        return `<p>${contentHtml || '&nbsp;'}</p>`; // Use &nbsp; for empty paragraphs to maintain space
      case 'heading':
        return `<h${node.attrs?.level || 1}>${contentHtml}</h${node.attrs?.level || 1}>`;
      case 'bulletList':
        return `<ul>${contentHtml}</ul>`;
      case 'orderedList':
        return `<ol>${contentHtml}</ol>`;
      case 'listItem':
        return `<li>${contentHtml}</li>`;
      case 'blockquote':
        return `<blockquote>${contentHtml}</blockquote>`;
      case 'codeBlock':
        return `<pre><code>${contentHtml}</code></pre>`;
      case 'horizontalRule':
        return `<hr>`;
      case 'hardBreak':
        return `<br>`;
      case 'image':
        return `<img src="${node.attrs?.src || ''}" alt="${node.attrs?.alt || ''}" title="${node.attrs?.title || ''}" />`;
      default:
        console.warn(`Unsupported node type: ${node.type}`);
        return contentHtml;
    }
  };

  htmlParts.push(processNode(jsonContent));
  return htmlParts.join('');
};

/**
 * Renders a JSON description into React elements.
 * Returns null if the description is empty.
 */
export const renderRichText = (
  jsonDescription: RichTextNode | null
): string | ReactElement | ReactElement[] | null => {
  if (!jsonDescription) {
    return null; // Return null for empty content
  }
  const htmlString = convertSaleorJsonToHtml(jsonDescription);
  if (!htmlString) {
    return null; // Also return null if the conversion results in an empty string
  }
  return parse(htmlString);
};