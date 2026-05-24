import { useState, useCallback, useRef } from 'react';

export function useAIChat() {
  const [messages, setMessages] = useState([
    { id: 1, content: 'Hi! Describe the React component you need, or draw it on the canvas.', isUser: false, type: 'text' }
  ]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);

  const sendMessage = useCallback(async (content, type = 'text') => {
    const newMsg = { id: Date.now(), content, isUser: true, type };
    setMessages(prev => [...prev, newMsg]);
    setInput('');
    setIsTyping(true);

    // TODO: Replace with actual API call via utils/api.js
    return new Promise((resolve) => {
      setTimeout(() => {
        const reply = {
          id: Date.now() + 1,
          content: `Here's a React component for "${content}": 
\`\`\`jsx
const MyComponent = () => <div className="p-4 bg-purple-500/10 rounded-xl">Hello from AI!</div>;
\`\`\`
You can test it in the sandbox.`,
          isUser: false,
          type: 'text'
        };
        setMessages(prev => [...prev, reply]);
        setIsTyping(false);
        resolve(reply);
      }, 1000);
    });
  }, []);

  const clearHistory = useCallback(() => {
    setMessages([{ id: 1, content: 'Hi! Describe the React component you need, or draw it on the canvas.', isUser: false, type: 'text' }]);
  }, []);

  return { messages, setMessages, input, setInput, sendMessage, isTyping, clearHistory };
}