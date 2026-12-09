import React, { useEffect, useState } from 'react';
import { X, CheckCircle, Clock, ShoppingBag } from 'lucide-react';
import { FreshArrivalStory } from '../types';

interface StoryViewerModalProps {
  story: FreshArrivalStory | null;
  onClose: () => void;
  onAddToList: (title: string) => void;
}

export const StoryViewerModal: React.FC<StoryViewerModalProps> = ({ story, onClose, onAddToList }) => {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (!story) return;
    setProgress(0);
    const interval = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          clearInterval(interval);
          onClose();
          return 100;
        }
        return prev + 2;
      });
    }, 100);
    return () => clearInterval(interval);
  }, [story, onClose]);

  if (!story) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="relative w-full max-w-sm overflow-hidden rounded-2xl bg-gradient-to-b from-stone-900 to-stone-950 p-5 text-white shadow-2xl">
        {/* Story Progress Bar */}
        <div className="mb-4 flex h-1 w-full overflow-hidden rounded-full bg-stone-700">
          <div
            className="h-full bg-emerald-400 transition-all duration-100 ease-linear"
            style={{ width: `${progress}%` }}
          />
        </div>

        {/* Story Header */}
        <div className="flex items-center justify-between pb-3">
          <div className="flex items-center space-x-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-950 border-2 border-emerald-400 text-xl">
              {story.icon}
            </div>
            <div>
              <div className="flex items-center gap-1.5 font-semibold text-stone-100">
                <span>{story.vendor}</span>
                <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-400 uppercase">
                  {story.badge}
                </span>
              </div>
              <div className="flex items-center gap-1 text-xs text-stone-400">
                <Clock className="h-3 w-3" />
                <span>{story.timeAgo}</span>
              </div>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-full bg-stone-800 p-1.5 text-stone-300 hover:bg-stone-700 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Story Visual Card */}
        <div className="my-4 flex flex-col items-center justify-center rounded-xl bg-gradient-to-br from-emerald-900/40 via-stone-900 to-amber-950/30 p-6 border border-emerald-500/20 text-center overflow-hidden relative">
          {story.imageUrl ? (
            <div className="w-full mb-3 rounded-lg overflow-hidden border border-white/10 max-h-48">
              <img src={story.imageUrl} alt={story.title} className="w-full h-full object-cover" />
            </div>
          ) : (
            <div className="relative mb-3">
              <span className={`text-6xl ${story.isGas ? 'animate-pulse' : 'animate-bounce'}`}>
                {story.icon}
              </span>
              {story.isGas && (
                <span className="absolute -top-2 -right-2 rounded-full bg-blue-500 text-white text-[10px] font-bold px-2 py-0.5 shadow-md">
                  12.5kg / 5kg
                </span>
              )}
            </div>
          )}

          <h3 className="text-xl font-bold text-white">{story.title}</h3>
          <p className="mt-2 text-xs text-stone-300 leading-relaxed max-w-xs">{story.description}</p>
          
          <div className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 border border-emerald-500/40 px-3 py-1 text-xs font-semibold text-emerald-300">
            <CheckCircle className="h-3.5 w-3.5" />
            <span>Today's Verified Rate: {story.verifiedRate}</span>
          </div>

          {story.isGas && (
            <p className="text-[10px] text-amber-300 mt-2 font-medium">
              ⚡ Live stock report from Kamal's Kade verified by local shoppers
            </p>
          )}
        </div>

        {/* Story Action */}
        <div className="mt-4 flex gap-2">
          <button
            onClick={() => {
              onAddToList(story.title);
              onClose();
            }}
            className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 py-3 font-semibold text-white shadow-lg transition-transform active:scale-95 text-sm"
          >
            <ShoppingBag className="h-4 w-4" />
            Add to My Grocery List
          </button>
        </div>
      </div>
    </div>
  );
};
