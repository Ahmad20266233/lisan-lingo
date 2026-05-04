import React from 'react';

interface SavedWordsSidebarProps {
  isOpen: boolean;
  words: string[];
  onClose: () => void;
  onWordClick: (word: string) => void;
  onRemoveClick: (word: string) => void;
}

const SavedWordsSidebar: React.FC<SavedWordsSidebarProps> = ({
  isOpen,
  words,
  onClose,
  onWordClick,
  onRemoveClick,
}) => {
  return (
    <div
      className={`fixed inset-0 z-50 transition-opacity duration-300 ${
        isOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'
      }`}
      aria-hidden={!isOpen}
    >
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/60"
        onClick={onClose}
      ></div>

      {/* Sidebar */}
      <div
        className={`absolute top-0 right-0 h-full w-full max-w-sm bg-background border-l border-border shadow-xl transform transition-transform duration-300 ease-in-out ${
          isOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="sidebar-title"
      >
        <div className="flex flex-col h-full">
          {/* Header */}
          <div className="flex items-center justify-between p-4 border-b border-border">
            <h2 id="sidebar-title" className="text-2xl font-bold text-text-primary">الكلمات المحفوظة</h2>
            <button
              onClick={onClose}
              className="p-2 rounded-full hover:bg-surface transition-colors"
              aria-label="إغلاق"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          {/* List */}
          <div className="flex-grow overflow-y-auto p-4">
            {words.length === 0 ? (
              <div className="text-center text-text-secondary mt-10 flex flex-col items-center gap-4">
                 <svg xmlns="http://www.w3.org/2000/svg" className="h-16 w-16 text-border" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z" />
                </svg>
                <p className="text-lg">قائمتك فارغة.</p>
                <p className="text-sm">ابحث عن كلمة واحفظها لتظهر هنا.</p>
              </div>
            ) : (
              <ul className="space-y-3">
                {words.map((word) => (
                  <li
                    key={word}
                    className="group bg-surface rounded-lg flex items-center justify-between p-3 transition-colors animate-fade-in"
                  >
                    <button
                      onClick={() => onWordClick(word)}
                      className="flex-grow text-right text-lg font-semibold hover:text-accent transition-colors"
                      lang="tr" 
                      dir="ltr"
                    >
                      {word}
                    </button>
                    <button
                      onClick={() => onRemoveClick(word)}
                      className="p-2 rounded-full text-text-secondary hover:bg-error-surface hover:text-error transition-colors"
                      aria-label={`إزالة ${word}`}
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                           <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default SavedWordsSidebar;