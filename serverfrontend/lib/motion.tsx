import React from 'react';

type Props = { children?: React.ReactNode } & { [key: string]: any };

const BLACKLIST = new Set([
  'initial',
  'animate',
  'transition',
  'whileHover',
  'whileTap',
  'variants',
]);

function cleanProps(props: Props) {
  const out: any = {};
  for (const key in props) {
    if (!BLACKLIST.has(key)) out[key] = (props as any)[key];
  }
  return out;
}

function mk(tag: keyof JSX.IntrinsicElements) {
  return (props: Props) => {
    const { children } = props;
    const rest = cleanProps(props);
    return React.createElement(tag, rest, children);
  };
}

export const motion = {
  div: mk('div'),
  h1: mk('h1'),
  p: mk('p'),
  button: mk('button'),
  svg: mk('svg'),
};

export default motion;
