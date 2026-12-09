import React, { useState } from 'react';
import {
  ArrowLeft,
  Award,
  Car,
  Check,
  CheckCircle2,
  HeartHandshake,
  Leaf,
  ShieldCheck,
  Sparkles,
  Store,
  Users,
} from 'lucide-react';
import { CommunityUpdateReport } from '../types';

interface PostVisitFeedbackScreenProps {
  storeName?: string;
  onBack: () => void;
  onSubmit: (report: Partial<CommunityUpdateReport>) => void;
  onViewRecommendations?: () => void;
  onOpenGuidelines?: () => void;
}

const QUICK_TAGS = [
  'Fresh vegetables',
  'Fresh fish',
  'Short queue',
  'Long queue',
  'Easy parking',
  'Parking full',
  'Good promotion',
  'Item out of stock',
];

export function PostVisitFeedbackScreen({
  storeName = 'Keells – Kandy City Centre',
  onBack,
  onSubmit,
  onViewRecommendations,
  onOpenGuidelines,
}: PostVisitFeedbackScreenProps) {
  const [crowdRating, setCrowdRating] = useState<'Quiet' | 'Moderate' | 'Busy' | null>('Moderate');
  const [parkingRating, setParkingRating] = useState<'Easy' | 'Limited' | 'Difficult' | null>('Easy');
  const [freshnessRating, setFreshnessRating] = useState<'Fresh' | 'Okay' | 'Poor' | null>('Fresh');
  const [itemsFoundRating, setItemsFoundRating] = useState<'Everything found' | 'Some items missing' | null>(
    'Everything found'
  );

  const [commentText, setCommentText] = useState('');
  const [selectedTags, setSelectedTags] = useState<string[]>(['Fresh vegetables', 'Easy parking']);
  const [isSubmitted, setIsSubmitted] = useState(false);

  const handleTagToggle = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const finalReportText = commentText.trim()
      ? commentText.trim()
      : selectedTags.length > 0
      ? `${selectedTags.join(', ')} reported today`
      : 'Everything in order, convenient visit';

    onSubmit({
      storeName,
      crowdRating: crowdRating || 'Moderate',
      parkingRating: parkingRating || 'Easy',
      freshnessRating: freshnessRating || 'Fresh',
      itemsFoundRating: itemsFoundRating || 'Everything found',
      text: finalReportText,
      tags: selectedTags,
      timeAgo: 'Just now',
      type: freshnessRating === 'Fresh' ? 'freshness' : 'general',
    });

    setIsSubmitted(true);
  };

  // Thank-you state view
  if (isSubmitted) {
    return (
      <div className="flex-1 flex flex-col bg-[#FAF9F5] p-5 justify-center items-center text-center max-w-md mx-auto w-full">
        <div className="w-full bg-white rounded-3xl border border-stone-200/90 p-6 shadow-sm space-y-4">
          <div className="h-16 w-16 mx-auto rounded-full bg-emerald-50 border-2 border-emerald-500/30 flex items-center justify-center text-emerald-600">
            <Check className="h-9 w-9 stroke-[3]" />
          </div>

          <div>
            <h2 className="text-lg font-black text-stone-900 leading-tight">
              Thank you — your update helps the next shopper.
            </h2>
            <p className="text-xs text-stone-500 mt-1">
              Your feedback for {storeName} is now live in the community decision feed.
            </p>
          </div>

          <div className="inline-flex items-center gap-1.5 bg-[#FFF4EB] border border-[#C85200]/30 px-3.5 py-1.5 rounded-full text-xs font-bold text-[#C85200]">
            <Award className="h-4 w-4" />
            <span>+10 community points earned</span>
          </div>

          <div className="p-3 bg-stone-50 rounded-2xl border border-stone-200/70 text-left text-xs space-y-1.5">
            <div className="flex justify-between text-stone-600">
              <span>Freshness rating:</span>
              <strong className="text-stone-900">{freshnessRating}</strong>
            </div>
            <div className="flex justify-between text-stone-600">
              <span>Crowd estimate:</span>
              <strong className="text-stone-900">{crowdRating}</strong>
            </div>
            <div className="flex justify-between text-stone-600">
              <span>Parking condition:</span>
              <strong className="text-stone-900">{parkingRating}</strong>
            </div>
          </div>

          <div className="space-y-2 pt-2">
            {onViewRecommendations && (
              <button
                type="button"
                onClick={onViewRecommendations}
                className="w-full rounded-2xl bg-[#C85200] hover:bg-[#B04700] py-3.5 text-xs font-extrabold text-white shadow-md shadow-orange-950/20 transition active:scale-[0.98]"
              >
                View updated recommendations
              </button>
            )}
            <button
              type="button"
              onClick={onBack}
              className="w-full rounded-2xl bg-white border border-stone-300 hover:bg-stone-50 py-3 text-xs font-bold text-stone-700 transition"
            >
              Back to Home
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col bg-[#FAF9F5] overflow-y-auto pb-44">
      {/* Header */}
      <div className="p-4 bg-white border-b border-stone-200/80 sticky top-0 z-10">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="h-9 w-9 rounded-full border border-stone-200 flex items-center justify-center text-stone-600 hover:bg-stone-50 transition active:scale-95"
            aria-label="Back"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <h1 className="text-base font-black text-stone-900 tracking-tight">
              Help the next shopper
            </h1>
            <p className="text-[11px] text-stone-500 leading-snug">
              You shopped at {storeName}. Share a quick update.
            </p>
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="p-4 space-y-4 max-w-md mx-auto w-full">
        {/* Moderation safety banner */}
        <div className="flex items-center justify-between rounded-xl bg-[#FFF4EB] border border-[#C85200]/20 px-3.5 py-2">
          <p className="text-[11px] text-stone-700 font-medium">
            <span className="font-bold text-[#C85200]">Notice: </span>
            Keep updates recent, respectful, and relevant.
          </p>
          {onOpenGuidelines && (
            <button
              type="button"
              onClick={onOpenGuidelines}
              className="text-[11px] font-bold text-[#C85200] hover:underline shrink-0 ml-2"
            >
              Guidelines
            </button>
          )}
        </div>

        {/* Question 1: Crowd */}
        <div className="rounded-2xl border border-stone-200/90 bg-white p-4 shadow-2xs space-y-2.5">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-[#C85200]" />
            <h3 className="text-xs font-extrabold text-stone-900">
              How was the crowd?
            </h3>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {(['Quiet', 'Moderate', 'Busy'] as const).map((lvl) => {
              const active = crowdRating === lvl;
              return (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setCrowdRating(lvl)}
                  className={`py-2.5 text-xs font-extrabold rounded-xl border transition-all ${
                    active
                      ? 'bg-[#FFF4EB] border-[#C85200] text-[#C85200] shadow-xs'
                      : 'bg-white border-stone-200 text-stone-700 hover:border-stone-300'
                  }`}
                >
                  {lvl}
                </button>
              );
            })}
          </div>
        </div>

        {/* Question 2: Parking */}
        <div className="rounded-2xl border border-stone-200/90 bg-white p-4 shadow-2xs space-y-2.5">
          <div className="flex items-center gap-2">
            <Car className="h-4 w-4 text-[#C85200]" />
            <h3 className="text-xs font-extrabold text-stone-900">
              How was parking?
            </h3>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {(['Easy', 'Limited', 'Difficult'] as const).map((lvl) => {
              const active = parkingRating === lvl;
              return (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setParkingRating(lvl)}
                  className={`py-2.5 text-xs font-extrabold rounded-xl border transition-all ${
                    active
                      ? 'bg-[#FFF4EB] border-[#C85200] text-[#C85200] shadow-xs'
                      : 'bg-white border-stone-200 text-stone-700 hover:border-stone-300'
                  }`}
                >
                  {lvl}
                </button>
              );
            })}
          </div>
        </div>

        {/* Question 3: Fresh Items */}
        <div className="rounded-2xl border border-stone-200/90 bg-white p-4 shadow-2xs space-y-2.5">
          <div className="flex items-center gap-2">
            <Leaf className="h-4 w-4 text-[#C85200]" />
            <h3 className="text-xs font-extrabold text-stone-900">
              How were the fresh items?
            </h3>
          </div>
          <p className="text-[11px] text-stone-500 leading-snug">
            Rate the fruits, vegetables, fish, meat, or bakery items you checked.
          </p>
          <div className="grid grid-cols-3 gap-2 pt-0.5">
            {(['Fresh', 'Okay', 'Poor'] as const).map((lvl) => {
              const active = freshnessRating === lvl;
              return (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setFreshnessRating(lvl)}
                  className={`py-2.5 text-xs font-extrabold rounded-xl border transition-all ${
                    active
                      ? 'bg-[#FFF4EB] border-[#C85200] text-[#C85200] shadow-xs'
                      : 'bg-white border-stone-200 text-stone-700 hover:border-stone-300'
                  }`}
                >
                  {lvl}
                </button>
              );
            })}
          </div>
        </div>

        {/* Question 4: Did you find your items? */}
        <div className="rounded-2xl border border-stone-200/90 bg-white p-4 shadow-2xs space-y-2.5">
          <div className="flex items-center gap-2">
            <Store className="h-4 w-4 text-[#C85200]" />
            <h3 className="text-xs font-extrabold text-stone-900">
              Did you find your items?
            </h3>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {(['Everything found', 'Some items missing'] as const).map((opt) => {
              const active = itemsFoundRating === opt;
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setItemsFoundRating(opt)}
                  className={`py-2.5 px-2 text-xs font-extrabold rounded-xl border text-center transition-all ${
                    active
                      ? 'bg-[#FFF4EB] border-[#C85200] text-[#C85200] shadow-xs'
                      : 'bg-white border-stone-200 text-stone-700 hover:border-stone-300'
                  }`}
                >
                  {opt}
                </button>
              );
            })}
          </div>
        </div>

        {/* Optional Comment Section */}
        <div className="rounded-2xl border border-stone-200/90 bg-white p-4 shadow-2xs space-y-2.5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-extrabold text-stone-900">
              Anything useful for the next shopper? (Optional)
            </label>
            <span className="text-[10px] text-stone-400 font-semibold">
              {commentText.length} / 200
            </span>
          </div>

          <textarea
            maxLength={200}
            rows={3}
            value={commentText}
            onChange={(e) => setCommentText(e.target.value)}
            placeholder="Example: Vegetables were fresh, but the checkout queue was long."
            className="w-full rounded-xl border border-stone-200 bg-[#FAF9F5] p-3 text-xs text-stone-800 placeholder:text-stone-400 focus:bg-white focus:border-[#C85200] focus:outline-none transition"
          />

          {/* Quick tags as tappable rounded chips */}
          <div className="pt-1">
            <p className="text-[10px] font-bold text-stone-400 uppercase tracking-wider mb-2">
              Tap suggested quick tags
            </p>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_TAGS.map((tag) => {
                const isSelected = selectedTags.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => handleTagToggle(tag)}
                    className={`rounded-full px-3 py-1 text-[11px] font-bold border transition-all ${
                      isSelected
                        ? 'bg-[#C85200] text-white border-[#C85200]'
                        : 'bg-stone-50 border-stone-200 text-stone-600 hover:bg-stone-100'
                    }`}
                  >
                    {isSelected ? `✓ ${tag}` : `+ ${tag}`}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Trust Note */}
        <div className="rounded-xl bg-stone-100/70 border border-stone-200/60 p-3 text-center">
          <p className="text-[11px] text-stone-500 leading-relaxed">
            Your update helps others. We show community estimates, not guarantees.
          </p>
        </div>

        {/* Sticky Primary CTA */}
        <div className="fixed bottom-16 left-0 right-0 max-w-md mx-auto p-4 bg-gradient-to-t from-[#FAF9F5] via-[#FAF9F5] to-transparent z-20">
          <button
            type="submit"
            className="w-full rounded-2xl bg-[#C85200] hover:bg-[#B04700] py-4 text-sm font-black text-white shadow-lg shadow-orange-950/20 transition active:scale-[0.98] flex items-center justify-center gap-2"
          >
            <span>Submit community update</span>
          </button>
        </div>
      </form>
    </div>
  );
}
