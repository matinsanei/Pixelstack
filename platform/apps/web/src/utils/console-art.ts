// Console ASCII Art for PixelStack
export const showConsoleArt = () => {
  if (typeof window === 'undefined') return;

  const art = `
╔═══════════════════════════════════════════════════════════╗
║                                                           ║
║   ██████╗ ██╗██╗  ██╗███████╗██╗     ███████╗████████╗    ║
║   ██╔══██╗██║╚██╗██╔╝██╔════╝██║     ██╔════╝╚══██╔══╝    ║
║   ██████╔╝██║ ╚███╔╝ █████╗  ██║     ███████╗   ██║       ║
║   ██╔═══╝ ██║ ██╔██╗ ██╔══╝  ██║     ╚════██║   ██║       ║
║   ██║     ██║██╔╝ ██╗███████╗███████╗███████║   ██║       ║
║   ╚═╝     ╚═╝╚═╝  ╚═╝╚══════╝╚══════╝╚══════╝   ╚═╝       ║
║                                                           ║
║              🚀 Welcome to PixelStack 🚀                  ║
║                                                           ║
║   Enterprise E-Commerce Platform                          ║
║   Built with Next.js 15 + TypeScript                      ║
║                                                           ║
╚═══════════════════════════════════════════════════════════╝
`;

  const styles = {
    title: 'color: #3b82f6; font-weight: bold; font-size: 16px;',
    subtitle: 'color: #10b981; font-weight: bold; font-size: 14px;',
    warning: 'color: #ef4444; font-weight: bold; font-size: 13px;',
    info: 'color: #6b7280; font-size: 12px;',
  };

  // Clear console first (optional)
  // console.clear();

  // Show ASCII Art
  console.log(art);

  // Show styled messages
  console.log('%c👨‍💻 Developer Tools Active', styles.title);
  console.log('%c⚡ Looking for something?', styles.subtitle);
  console.log('%c📧 Contact: dev@pixelstack.cloud', styles.info);
  
  console.log('\n%c⚠️  SECURITY WARNING', styles.warning);
  console.log('%cDo not paste any code here unless you know what you\'re doing!', styles.info);
  console.log('%cScammers may try to trick you into running malicious code.', styles.info);
  
  console.log('\n%c💡 Tip: Check out our API documentation', styles.subtitle);
  console.log('%c📚 https://docs.pixelstack.cloud', styles.info);
};
