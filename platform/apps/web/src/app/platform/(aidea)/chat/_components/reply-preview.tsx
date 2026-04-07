// chat/_components/reply-preview.tsx
'use client';

interface ReplyPreviewProps {
  replyTo: {
    id: string;
    content: string;
    senderName: string;
    type: 'text' | 'voice' | 'image' | 'file';
  };
  onCancel?: () => void;
  isInBubble?: boolean; // نمایش داخل حباب یا input
}

export default function ReplyPreview({ 
  replyTo, 
  onCancel,
  isInBubble = false
}: ReplyPreviewProps) {
  const getTypeIcon = () => {
    switch (replyTo.type) {
      case 'voice':
        return (
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" style={{ flexShrink: 0 }}>
            <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" 
              fill="currentColor"/>
            <path d="M19 10v2a7 7 0 0 1-14 0v-2M12 19v4M8 23h8" 
              stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
          </svg>
        );
      case 'image':
        return (
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" style={{ flexShrink: 0 }}>
            <rect x="3" y="3" width="18" height="18" rx="2" stroke="currentColor" strokeWidth="1.5"/>
            <circle cx="8.5" cy="8.5" r="1.5" fill="currentColor"/>
            <path d="M21 15l-5-5L5 21" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
          </svg>
        );
      case 'file':
        return (
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" style={{ flexShrink: 0 }}>
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" 
              stroke="currentColor" strokeWidth="1.5"/>
            <path d="M14 2v6h6M16 13H8M16 17H8M10 9H8" 
              stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
          </svg>
        );
      default:
        return null;
    }
  };

  const getPreviewText = () => {
    switch (replyTo.type) {
      case 'voice': return '🎵 پیام صوتی';
      case 'image': return '🖼️ تصویر';
      case 'file': return '📎 فایل';
      default: return replyTo.content;
    }
  };

  return (
    <div style={{
      display: 'flex',
      alignItems: 'stretch',
      gap: '8px',
      padding: isInBubble ? '6px 8px' : '8px 12px',
      background: isInBubble ? 'rgba(99, 102, 241, 0.08)' : 'rgba(99, 102, 241, 0.1)',
      borderRadius: isInBubble ? '6px' : '8px',
      borderLeft: '2.5px solid #6366f1',
      marginBottom: isInBubble ? '8px' : '0',
      position: 'relative',
    }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        {/* Sender name */}
        <div style={{
          fontSize: '11px',
          fontWeight: 600,
          color: '#6366f1',
          marginBottom: '2px',
          display: 'flex',
          alignItems: 'center',
          gap: '4px'
        }}>
          <svg width="10" height="10" viewBox="0 0 24 24" fill="none">
            <path d="M3 10H21M3 14H11" stroke="currentColor" strokeWidth="2" 
              strokeLinecap="round"/>
          </svg>
          {replyTo.senderName}
        </div>

        {/* Content preview */}
        <div style={{
          fontSize: '12px',
          color: 'rgba(255,255,255,0.5)',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
          display: 'flex',
          alignItems: 'center',
          gap: '4px',
        }}>
          {getTypeIcon()}
          <span>{getPreviewText()}</span>
        </div>
      </div>

      {/* Cancel button - فقط در input bar */}
      {!isInBubble && onCancel && (
        <button
          onClick={onCancel}
          style={{
            background: 'rgba(255,255,255,0.1)',
            border: 'none',
            borderRadius: '50%',
            width: '20px',
            height: '20px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            color: 'rgba(255,255,255,0.6)',
            flexShrink: 0,
            alignSelf: 'center',
          }}
        >
          <svg width="10" height="10" viewBox="0 0 24 24" fill="none">
            <path d="M18 6L6 18M6 6l12 12" stroke="currentColor" 
              strokeWidth="2.5" strokeLinecap="round"/>
          </svg>
        </button>
      )}
    </div>
  );
}
