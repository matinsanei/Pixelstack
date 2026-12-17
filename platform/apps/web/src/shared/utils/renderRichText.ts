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

const escapeHtml = (value: string): string =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const sanitizeUrl = (raw?: string): string => {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (trimmed.startsWith('/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (['http:', 'https:', 'mailto:', 'tel:'].includes(parsed.protocol)) {
      return trimmed;
    }
  } catch {
    return '';
  }
  return '';
};

export const convertSaleorJsonToHtml = (jsonContent: RichTextNode | null): string => {
  if (!jsonContent || typeof jsonContent !== 'object' || !jsonContent.content) {
    return '';
  }

  const htmlParts: string[] = [];

  const processMarks = (textNode: RichTextNode): string => {
    let text = escapeHtml(textNode.text || '');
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
          case 'link': {
            const safeHref = escapeHtml(sanitizeUrl(mark.attrs?.href));
            const target = mark.attrs?.target === '_blank' ? '_blank' : '';
            const targetAttr = target ? ' target="_blank" rel="noopener noreferrer"' : '';
            text = `<a href="${safeHref}"${targetAttr}>${text}</a>`;
            break;
          }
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
      case 'heading': {
        const level = Math.min(6, Math.max(1, Number(node.attrs?.level) || 2));
        return `<h${level}>${contentHtml}</h${level}>`;
      }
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
      case 'image': {
        const safeSrc = escapeHtml(sanitizeUrl(node.attrs?.src));
        const safeAlt = escapeHtml(node.attrs?.alt || '');
        const safeTitle = escapeHtml(node.attrs?.title || '');
        return `<img src="${safeSrc}" alt="${safeAlt}" title="${safeTitle}" />`;
      }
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