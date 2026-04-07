// chat/_components/read-receipts.tsx
'use client';

import { ReadReceipt } from './types';

interface ReadReceiptsProps {
  receipts: ReadReceipt[];
  maxVisible?: number;
}

export default function ReadReceipts({ 
  receipts, 
  maxVisible = 3 
}: ReadReceiptsProps) {
  if (!receipts || receipts.length === 0) return null;

  const visible = receipts.slice(0, maxVisible);
  const remaining = receipts.length - maxVisible;

  const formatTime = (date: Date) => {
    return new Intl.DateTimeFormat('fa-IR', {
      hour: '2-digit',
      minute: '2-digit'
    }).format(date);
  };

  return (
    <div style={{
      display: 'flex',
      alignItems: 'center',
      gap: '2px',
      justifyContent: 'flex-end',
      marginTop: '2px'
    }}>
      {/* Avatar stack */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        flexDirection: 'row-reverse'
      }}>
        {visible.map((receipt, index) => (
          <div
            key={receipt.userId}
            title={`${receipt.userName} - ${formatTime(receipt.readAt)}`}
            style={{
              width: '14px',
              height: '14px',
              borderRadius: '50%',
              background: receipt.userAvatar 
                ? `url(${receipt.userAvatar})` 
                : 'linear-gradient(135deg, #6366f1, #8b5cf6)',
              backgroundSize: 'cover',
              border: '1.5px solid #1e1e2e',
              marginLeft: index > 0 ? '-4px' : '0',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '7px',
              color: 'white',
              fontWeight: 700,
              cursor: 'default',
              position: 'relative',
              zIndex: visible.length - index,
              flexShrink: 0,
            }}
          >
            {!receipt.userAvatar && receipt.userName.charAt(0).toUpperCase()}
          </div>
        ))}
      </div>

      {/* Remaining count */}
      {remaining > 0 && (
        <span style={{
          fontSize: '10px',
          color: '#6366f1',
          fontWeight: 600,
        }}>
          +{remaining}
        </span>
      )}

      {/* Seen icon */}
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none">
        <path 
          d="M1.5 12.5L5.57574 16.5757C5.81005 16.8101 6.18995 16.8101 6.42426 16.5757L9 14M12 9L15.5 5.5M8 12.5L12.0757 16.5757C12.3101 16.8101 12.6899 16.8101 12.9243 16.5757L22.5 7" 
          stroke="#6366f1" 
          strokeWidth="1.5" 
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}
