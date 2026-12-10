import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  Check,
  CheckCircle2,
  FileText,
  Image as ImageIcon,
  Info,
  Loader2,
  Mic,
  MicOff,
  Receipt,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  ExtractedGroceryItem,
  ExtractionApiResponse,
  GroceryItem,
  Language,
  MerchantProduct,
} from '../types';
import { TRANSLATIONS } from '../data/mockData';
import {
  buildGroceryItemFromMatch,
  matchGroceryInput,
  normalizeToBaseQuantity,
  PRODUCT_CATALOG,
} from '../utils/productMatcher';

interface ScannerModalProps {
  type: 'camera' | 'mic';
  language?: Language;
  onClose: () => void;
  onItemsDetected: (items: GroceryItem[]) => void;
  merchantProducts?: MerchantProduct[];
  onOpenReceiptPriceReview?: (payload: {
    receiptStoreName?: string;
    receiptDate?: string;
    items: ExtractedGroceryItem[];
  }) => void;
}

interface ReviewItem {
  tempId: string;
  selected: boolean;
  rawText: string;
  name: string;
  quantity: number;
  unit: string;
  catalogId: string;
  category: string;
  icon: string;
  priceUnit: 'kg' | 'pcs' | 'L' | 'pack' | 'bundle' | 'bottle';
  aiConfidence: 'high' | 'medium' | 'low';
  matchConfidence: 'exact' | 'high' | 'uncertain' | 'unmatched';
  needsConfirmation: boolean;
  reason?: string;
  detectedLanguage?: string;
  extractionSource: 'gemini_ai_confirmed' | 'manual';
}

const ALLOWED_UNITS = [
  'kg',
  '5kg pack',
  '500g',
  '250g',
  '100g',
  'g',
  'L',
  'ml',
  'pcs',
  'pack',
  'bottle',
  'bundle',
  'dozen',
];

async function resizeImageToJpegBase64(file: File, maxDimension = 1600): Promise<{ base64: string; mimeType: string; previewUrl: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) {
        reject(new Error('Empty image data.'));
        return;
      }

      const img = new window.Image();
      img.onerror = () => {
        // Fallback: pass original data URL if browser cannot decode (e.g., HEIC)
        const commaIdx = dataUrl.indexOf(',');
        resolve({
          base64: commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl,
          mimeType: file.type || 'image/jpeg',
          previewUrl: dataUrl,
        });
      };
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          const scale = maxDimension / Math.max(width, height);
          width = Math.max(1, Math.round(width * scale));
          height = Math.max(1, Math.round(height * scale));
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          const commaIdx = dataUrl.indexOf(',');
          resolve({
            base64: commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl,
            mimeType: file.type || 'image/jpeg',
            previewUrl: dataUrl,
          });
          return;
        }
        // Fill white before drawing so transparent PNGs do not render with black backgrounds in JPEG
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        const compressedUrl = canvas.toDataURL('image/jpeg', 0.86);
        const commaIdx = compressedUrl.indexOf(',');
        resolve({
          base64: commaIdx >= 0 ? compressedUrl.slice(commaIdx + 1) : compressedUrl,
          mimeType: 'image/jpeg',
          previewUrl: compressedUrl,
        });
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

export const ScannerModal: React.FC<ScannerModalProps> = ({
  type,
  language = 'en',
  onClose,
  onItemsDetected,
  merchantProducts = [],
  onOpenReceiptPriceReview,
}) => {
  const t = TRANSLATIONS[language];
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const uploadInputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<any>(null);
  const lastImagePayloadRef = useRef<{ base64: string; mimeType: string } | null>(null);

  const [sourceHint, setSourceHint] = useState<'handwritten_list' | 'receipt'>('handwritten_list');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [selectedFileName, setSelectedFileName] = useState<string>('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [warningMessage, setWarningMessage] = useState<string | null>(null);
  const [detectedLanguages, setDetectedLanguages] = useState<string[]>([]);
  const [reviewItems, setReviewItems] = useState<ReviewItem[]>([]);
  const [hasReviewed, setHasReviewed] = useState(false);
  const [lastReceiptPayload, setLastReceiptPayload] = useState<{
    receiptStoreName?: string;
    receiptDate?: string;
    items: ExtractedGroceryItem[];
  } | null>(null);

  // Voice / Multilingual note states
  const [noteInput, setNoteInput] = useState('');
  const [speechLang, setSpeechLang] = useState<'en-LK' | 'si-LK' | 'ta-LK'>(() =>
    language === 'si' ? 'si-LK' : language === 'ta' ? 'ta-LK' : 'en-LK'
  );
  const [isListening, setIsListening] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(false);
  const [micPermissionState, setMicPermissionState] = useState<
    'unknown' | 'granted' | 'prompt' | 'denied'
  >('unknown');
  const [micIssue, setMicIssue] = useState<
    'none' | 'denied' | 'embedded_blocked' | 'no_speech' | 'hardware' | 'network' | 'unsupported'
  >('none');
  const [micRetryNotice, setMicRetryNotice] = useState<string | null>(null);
  const [isEmbeddedFrame] = useState<boolean>(() => {
    try {
      return window.self !== window.top;
    } catch {
      return true;
    }
  });

  useEffect(() => {
    const win = window as unknown as Record<string, unknown>;
    const supported = Boolean(win.SpeechRecognition || win.webkitSpeechRecognition);
    setSpeechSupported(supported);

    // Passive permission status check only — never requests microphone access on mount
    let permissionStatus: PermissionStatus | null = null;
    let cancelled = false;
    if (type === 'mic' && typeof navigator !== 'undefined' && navigator.permissions?.query) {
      navigator.permissions
        .query({ name: 'microphone' as PermissionName })
        .then((status) => {
          if (cancelled) return;
          permissionStatus = status;
          const applyState = (state: PermissionState) => {
            setMicPermissionState(state);
            if (state === 'granted') {
              setMicIssue((prev) =>
                prev === 'denied' || prev === 'embedded_blocked' ? 'none' : prev
              );
              setMicRetryNotice(null);
            }
          };
          applyState(status.state);
          status.onchange = () => {
            if (!cancelled) applyState(status.state);
          };
        })
        .catch(() => {
          // Some browsers (e.g., Safari/Firefox) do not support querying 'microphone' permission
        });
    }

    return () => {
      cancelled = true;
      if (permissionStatus) {
        permissionStatus.onchange = null;
      }
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore cleanup error
        }
      }
    };
  }, [type]);

  const mapExtractedToReviewItems = (
    items: ExtractedGroceryItem[],
    extractionSource: 'gemini_ai_confirmed' | 'manual'
  ): ReviewItem[] => {
    return items.map((item, idx) => {
      const matched = matchGroceryInput(
        item.normalizedName || item.rawText,
        item.quantity,
        item.unit,
        merchantProducts
      );
      const needsConfirm = item.needsConfirmation || matched.needsConfirmation || item.confidence !== 'high';
      const combinedReason = [item.uncertaintyReason, matched.reason].filter(Boolean).join(' ');

      return {
        tempId: `rev-${Date.now()}-${idx}`,
        selected: true,
        rawText: item.rawText || item.normalizedName,
        name: matched.canonicalName,
        quantity: matched.quantity,
        unit: matched.unit,
        catalogId: matched.catalogId || '',
        category: matched.category,
        icon: matched.icon,
        priceUnit: matched.priceUnit,
        aiConfidence: item.confidence,
        matchConfidence: matched.matchConfidence,
        needsConfirmation: needsConfirm,
        reason: combinedReason || undefined,
        detectedLanguage: item.detectedLanguage,
        extractionSource,
      };
    });
  };

  const runImageExtraction = async (base64: string, mimeType: string) => {
    setErrorMessage(null);
    setWarningMessage(null);
    setReviewItems([]);
    setDetectedLanguages([]);
    setIsProcessing(true);

    try {
      const response = await fetch('/api/extract-list', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: base64,
          mimeType,
          sourceHint,
        }),
      });

      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(
          typeof payload.error === 'string'
            ? payload.error
            : 'Unable to extract items from this image right now.'
        );
      }

      const data = payload as ExtractionApiResponse;
      setDetectedLanguages(data.detectedLanguages || []);

      if (!data.isValidGroceryImage) {
        setWarningMessage(
          data.warningMessage ||
            'This photo does not appear to be a handwritten grocery list or printed receipt. Please upload a clearer list photo or add items manually.'
        );
        setReviewItems([]);
        return;
      }

      if (data.warningMessage) {
        setWarningMessage(data.warningMessage);
      }

      if (!data.items || data.items.length === 0) {
        setWarningMessage(
          data.warningMessage ||
            'No readable grocery items were detected in this image. Try better lighting or add your items manually.'
        );
        setReviewItems([]);
        return;
      }

      setReviewItems(mapExtractedToReviewItems(data.items, 'gemini_ai_confirmed'));
      setHasReviewed(false);
      if (data.documentType === 'printed_receipt' || sourceHint === 'receipt') {
        setLastReceiptPayload({
          receiptStoreName: data.receiptStoreName,
          receiptDate: data.receiptDate,
          items: data.items,
        });
      } else {
        setLastReceiptPayload(null);
      }
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Could not reach the Gemini extraction service. You can retry or add items manually.'
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const handleImageSelected = async (file: File | undefined) => {
    if (!file) return;
    setErrorMessage(null);
    setWarningMessage(null);
    setReviewItems([]);
    setDetectedLanguages([]);
    setSelectedFileName(file.name);

    if (!file.type.startsWith('image/')) {
      setErrorMessage('Please select a valid image file (JPG, PNG, or WEBP).');
      return;
    }
    if (file.size > 12 * 1024 * 1024) {
      setErrorMessage('Image file is larger than 12 MB. Please capture or choose a smaller photo.');
      return;
    }

    setIsProcessing(true);
    try {
      const { base64, mimeType, previewUrl: url } = await resizeImageToJpegBase64(file);
      setPreviewUrl(url);
      lastImagePayloadRef.current = { base64, mimeType };
      await runImageExtraction(base64, mimeType);
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Could not prepare this photo for scanning. Please retry or add items manually.'
      );
      setIsProcessing(false);
    }
  };

  const handleRetryImageScan = () => {
    if (!lastImagePayloadRef.current || isProcessing) return;
    const { base64, mimeType } = lastImagePayloadRef.current;
    void runImageExtraction(base64, mimeType);
  };

  const startVoiceCapture = (isRetry = false) => {
    setErrorMessage(null);
    setMicRetryNotice(null);

    const win = window as unknown as Record<string, any>;
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      setMicIssue('unsupported');
      return;
    }

    try {
      const recognition = new SpeechRec();
      recognition.lang = speechLang;
      recognition.continuous = false;
      recognition.interimResults = true;

      recognition.onstart = () => {
        setIsListening(true);
        setMicPermissionState('granted');
        setMicIssue('none');
        setMicRetryNotice(null);
      };
      recognition.onend = () => setIsListening(false);
      recognition.onerror = (ev: any) => {
        setIsListening(false);
        const code = String(ev?.error || '').toLowerCase();
        if (code === 'aborted') return;

        if (code === 'not-allowed' || code === 'service-not-allowed') {
          if (isEmbeddedFrame) {
            setMicIssue('embedded_blocked');
          } else {
            setMicPermissionState('denied');
            setMicIssue('denied');
          }
          if (isRetry) {
            setMicRetryNotice(t.micRetryStillBlocked);
          }
          return;
        }
        if (code === 'no-speech') {
          setMicIssue('no_speech');
          return;
        }
        if (code === 'audio-capture') {
          setMicIssue('hardware');
          return;
        }
        if (code === 'network') {
          setMicIssue('network');
          return;
        }
        setMicIssue(isEmbeddedFrame ? 'embedded_blocked' : 'denied');
      };
      recognition.onresult = (event: any) => {
        let transcript = '';
        for (let i = 0; i < event.results.length; i++) {
          transcript += event.results[i][0].transcript;
        }
        setNoteInput((prev) => (prev && !prev.endsWith(' ') ? `${prev}, ${transcript}` : `${prev}${transcript}`).trim());
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch (err: unknown) {
      setIsListening(false);
      const errName = err instanceof Error ? err.name : '';
      if (errName === 'NotAllowedError' || errName === 'SecurityError') {
        if (isEmbeddedFrame) {
          setMicIssue('embedded_blocked');
        } else {
          setMicPermissionState('denied');
          setMicIssue('denied');
        }
        if (isRetry) {
          setMicRetryNotice(t.micRetryStillBlocked);
        }
      } else {
        setMicIssue('hardware');
      }
    }
  };

  const handleToggleVoice = () => {
    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }
    startVoiceCapture(false);
  };

  const handleRetryMicrophone = async () => {
    if (isListening && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      setIsListening(false);
    }

    // Re-check passive permission state if browser supports it before retrying capture
    if (typeof navigator !== 'undefined' && navigator.permissions?.query) {
      try {
        const status = await navigator.permissions.query({ name: 'microphone' as PermissionName });
        setMicPermissionState(status.state);
      } catch {
        // ignore unsupported query
      }
    }

    startVoiceCapture(true);
  };

  const handleExtractFromNoteWithGemini = async () => {
    const trimmed = noteInput.trim();
    if (!trimmed) {
      setErrorMessage('Please speak or type at least one grocery item first.');
      return;
    }
    setErrorMessage(null);
    setWarningMessage(null);
    setIsProcessing(true);

    try {
      const response = await fetch('/api/extract-list', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ textInput: trimmed }),
      });

      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(
          typeof payload.error === 'string'
            ? payload.error
            : 'Gemini text parsing is unavailable right now.'
        );
      }

      const data = payload as ExtractionApiResponse;
      setDetectedLanguages(data.detectedLanguages || []);
      if (data.warningMessage) setWarningMessage(data.warningMessage);

      if (!data.items || data.items.length === 0) {
        setWarningMessage('No grocery items could be parsed from that note. Please adjust the wording or use local parsing.');
        setReviewItems([]);
        return;
      }

      setReviewItems(mapExtractedToReviewItems(data.items, 'gemini_ai_confirmed'));
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Gemini extraction failed. You can use the local catalog parser fallback below.'
      );
    } finally {
      setIsProcessing(false);
    }
  };

  // Transparent local fallback (never pretends to be Gemini AI)
  const handleLocalFallbackParse = () => {
    const trimmed = noteInput.trim();
    if (!trimmed) {
      setErrorMessage('Please enter grocery items separated by commas or new lines.');
      return;
    }
    setErrorMessage(null);
    setWarningMessage('Parsed locally using the offline Sri Lankan product matcher (AI service not used). Please verify each item.');
    const chunks = trimmed
      .split(/[\n,;]+/)
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 25);

    const parsed: ReviewItem[] = chunks.map((chunk, idx) => {
      const matched = matchGroceryInput(chunk, undefined, undefined, merchantProducts);
      return {
        tempId: `local-${Date.now()}-${idx}`,
        selected: true,
        rawText: chunk,
        name: matched.canonicalName,
        quantity: matched.quantity,
        unit: matched.unit,
        catalogId: matched.catalogId || '',
        category: matched.category,
        icon: matched.icon,
        priceUnit: matched.priceUnit,
        aiConfidence: matched.matchConfidence === 'exact' ? 'high' : 'medium',
        matchConfidence: matched.matchConfidence,
        needsConfirmation: true,
        reason: matched.reason || 'Local matcher fallback — confirm quantity and product match.',
        extractionSource: 'manual',
      };
    });
    setReviewItems(parsed);
  };

  const updateReviewItem = (tempId: string, patch: Partial<ReviewItem>) => {
    setReviewItems((prev) =>
      prev.map((item) => (item.tempId === tempId ? { ...item, ...patch } : item))
    );
  };

  const handleCatalogPick = (tempId: string, catalogId: string) => {
    const cat = PRODUCT_CATALOG.find((p) => p.id === catalogId);
    if (!cat) {
      updateReviewItem(tempId, {
        catalogId: '',
        matchConfidence: 'unmatched',
        needsConfirmation: true,
      });
      return;
    }
    updateReviewItem(tempId, {
      catalogId: cat.id,
      name: cat.canonicalName,
      category: cat.category,
      icon: cat.icon,
      priceUnit: cat.priceUnit,
      matchConfidence: 'exact',
      needsConfirmation: false,
      reason: undefined,
    });
  };

  const handleConfirmAndAdd = () => {
    const chosen = reviewItems.filter((item) => item.selected && item.name.trim().length > 0);
    if (chosen.length === 0) {
      setErrorMessage('Select at least one confirmed item to add to your grocery list.');
      return;
    }

    const built: GroceryItem[] = chosen.map((item) => {
      const normalizedBaseQty = normalizeToBaseQuantity(item.quantity, item.unit, item.priceUnit);
      return buildGroceryItemFromMatch(
        item.rawText,
        {
          catalogId: item.catalogId || null,
          canonicalName: item.name.trim(),
          category: item.category,
          icon: item.icon,
          quantity: Number(item.quantity) > 0 ? Number(item.quantity) : 1,
          unit: item.unit,
          normalizedBaseQty,
          priceUnit: item.priceUnit,
          matchConfidence: item.catalogId ? 'exact' : 'unmatched',
          needsConfirmation: !item.catalogId,
          reason: item.catalogId
            ? undefined
            : 'Custom item not in Kandy catalog — store prices will show as missing.',
          suggestions: [],
        },
        item.extractionSource,
        !item.catalogId
      );
    });

    onItemsDetected(built);
    onClose();
  };

  const selectedCount = reviewItems.filter((i) => i.selected).length;
  const uncertainCount = reviewItems.filter((i) => i.selected && i.needsConfirmation).length;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 p-0 sm:p-4 backdrop-blur-xs">
      <div className="relative w-full max-w-md max-h-[92vh] rounded-t-3xl sm:rounded-3xl bg-white shadow-2xl border border-stone-200 flex flex-col overflow-hidden">
        {/* Header */}
        <div className="p-4 border-b border-stone-100 flex items-center justify-between bg-[#FAF9F5] shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#FFF4EB] text-[#C85200] border border-[#C85200]/20">
              {type === 'camera' ? <Camera className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
            </div>
            <div>
              <h3 className="text-sm font-black text-stone-900">
                {type === 'camera'
                  ? 'Scan List or Receipt (Gemini AI)'
                  : 'Multilingual Voice & Note Parser'}
              </h3>
              <p className="text-[11px] text-stone-500">
                Sinhala · தமிழ் · English · Singlish supported
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-full p-1.5 text-stone-400 hover:bg-stone-200/70 hover:text-stone-700 transition"
            aria-label="Close scanner"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 overflow-y-auto space-y-3.5 flex-1">
          {type === 'camera' ? (
            <>
              {/* Source type toggle */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setSourceHint('handwritten_list')}
                  className={`flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-bold transition ${
                    sourceHint === 'handwritten_list'
                      ? 'bg-[#FFF4EB] border-[#C85200] text-[#C85200]'
                      : 'bg-white border-stone-200 text-stone-600 hover:bg-stone-50'
                  }`}
                >
                  <FileText className="h-3.5 w-3.5" />
                  Handwritten List
                </button>
                <button
                  type="button"
                  onClick={() => setSourceHint('receipt')}
                  className={`flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-bold transition ${
                    sourceHint === 'receipt'
                      ? 'bg-[#FFF4EB] border-[#C85200] text-[#C85200]'
                      : 'bg-white border-stone-200 text-stone-600 hover:bg-stone-50'
                  }`}
                >
                  <Receipt className="h-3.5 w-3.5" />
                  Printed Receipt
                </button>
              </div>

              {/* Hidden file inputs */}
              <input
                ref={cameraInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/heic"
                capture="environment"
                className="hidden"
                onChange={(e) => {
                  handleImageSelected(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
              <input
                ref={uploadInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/heic"
                className="hidden"
                onChange={(e) => {
                  handleImageSelected(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />

              {/* Capture & Upload Controls */}
              <div className="rounded-2xl border border-dashed border-stone-300 bg-[#FAF9F5] p-3.5 space-y-3">
                {previewUrl ? (
                  <div className="relative rounded-xl overflow-hidden border border-stone-200 bg-stone-900/5">
                    <img
                      src={previewUrl}
                      alt="Uploaded grocery list preview"
                      className="w-full max-h-44 object-contain bg-stone-950/5"
                    />
                    <div className="px-2.5 py-1.5 bg-white/95 border-t border-stone-200 flex items-center justify-between text-[10px] text-stone-600">
                      <span className="truncate font-medium">{selectedFileName || 'Captured photo'}</span>
                      <button
                        type="button"
                        onClick={() => uploadInputRef.current?.click()}
                        className="font-bold text-[#C85200] hover:underline shrink-0 ml-2"
                      >
                        Change photo
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-2">
                    <ImageIcon className="h-7 w-7 text-stone-400 mx-auto mb-1.5" />
                    <p className="text-xs font-bold text-stone-800">
                      Capture or upload a grocery list or receipt
                    </p>
                    <p className="text-[11px] text-stone-500 mt-0.5">
                      Supports Sinhala (සිංහල), Tamil (தமிழ்), English &amp; Singlish notes.
                    </p>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={isProcessing}
                    onClick={() => cameraInputRef.current?.click()}
                    className="flex items-center justify-center gap-1.5 rounded-xl bg-[#C85200] hover:bg-[#B04700] disabled:opacity-60 py-2.5 px-3 text-xs font-bold text-white shadow-xs transition"
                  >
                    <Camera className="h-3.5 w-3.5" />
                    Take Photo
                  </button>
                  <button
                    type="button"
                    disabled={isProcessing}
                    onClick={() => uploadInputRef.current?.click()}
                    className="flex items-center justify-center gap-1.5 rounded-xl bg-stone-900 hover:bg-stone-800 disabled:opacity-60 py-2.5 px-3 text-xs font-bold text-white shadow-xs transition"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    Upload Image
                  </button>
                </div>
              </div>
            </>
          ) : (
            /* Voice & Multilingual Note Mode */
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-stone-600">Voice language:</span>
                <div className="flex gap-1">
                  {([
                    { code: 'en-LK', label: 'English' },
                    { code: 'si-LK', label: 'සිංහල' },
                    { code: 'ta-LK', label: 'தமிழ்' },
                  ] as const).map((lang) => (
                    <button
                      key={lang.code}
                      type="button"
                      onClick={() => setSpeechLang(lang.code)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition ${
                        speechLang === lang.code
                          ? 'bg-[#C85200] text-white border-[#C85200]'
                          : 'bg-white text-stone-600 border-stone-200'
                      }`}
                    >
                      {lang.label}
                    </button>
                  ))}
                </div>
              </div>

              <textarea
                rows={3}
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                placeholder='Speak or type e.g. "කීරි සම්බා 5kg, pol gedi 2, parippu 1kg, சின்ன வெங்காயம் 500g, carrots 500g"'
                className="w-full rounded-2xl border border-stone-300 bg-[#FAF9F5] p-3 text-xs text-stone-900 focus:border-[#C85200] focus:outline-none focus:bg-white"
              />

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={!speechSupported || isProcessing}
                  onClick={handleToggleVoice}
                  className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 px-3 text-xs font-bold border transition ${
                    isListening
                      ? 'bg-rose-600 text-white border-rose-600 animate-pulse'
                      : 'bg-white text-stone-800 border-stone-300 hover:bg-stone-50 disabled:opacity-50'
                  }`}
                >
                  {isListening ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5 text-[#C85200]" />}
                  {isListening ? 'Stop Listening' : speechSupported ? 'Start Voice Mic' : 'Mic Unsupported'}
                </button>
                <button
                  type="button"
                  disabled={isProcessing || !noteInput.trim()}
                  onClick={handleExtractFromNoteWithGemini}
                  className="flex items-center justify-center gap-1.5 rounded-xl bg-[#C85200] hover:bg-[#B04700] disabled:opacity-50 py-2.5 px-3 text-xs font-bold text-white shadow-xs transition"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Extract with Gemini
                </button>
              </div>

              {/* Short Microphone Permission Reminder (directly below Start Voice Mic) */}
              <div className="flex items-start gap-1.5 rounded-xl bg-[#FFF4EB]/80 border border-amber-200/80 px-2.5 py-2 text-[11px] text-amber-950/90">
                <Info className="h-3.5 w-3.5 text-[#C85200] shrink-0 mt-0.5" />
                <p className="leading-snug">{t.micReminder}</p>
              </div>

              {/* User-Friendly Microphone Permission & Embedded Restriction Guidance */}
              {(micIssue !== 'none' || micPermissionState === 'denied' || !speechSupported) && (
                <div className="rounded-2xl border border-amber-300 bg-amber-50 p-3 space-y-2.5 text-xs text-amber-950">
                  {!speechSupported || micIssue === 'unsupported' ? (
                    <div className="flex items-start gap-2">
                      <MicOff className="h-4 w-4 text-[#C85200] shrink-0 mt-0.5" />
                      <p className="leading-snug font-medium">{t.micUnsupported}</p>
                    </div>
                  ) : micIssue === 'embedded_blocked' ||
                    (isEmbeddedFrame && micPermissionState === 'denied') ? (
                    <>
                      <div className="flex items-start gap-2">
                        <AlertTriangle className="h-4 w-4 text-[#C85200] shrink-0 mt-0.5" />
                        <div className="space-y-1">
                          <p className="font-extrabold text-stone-900">{t.micEmbeddedTitle}</p>
                          <p className="text-[11px] leading-snug text-amber-950/90">
                            {t.micEmbeddedNote}
                          </p>
                          <p className="text-[11px] leading-snug text-stone-700 pt-0.5">
                            {t.micEmbeddedCheckSettings}
                          </p>
                        </div>
                      </div>
                    </>
                  ) : micIssue === 'denied' || micPermissionState === 'denied' ? (
                    <div className="flex items-start gap-2">
                      <AlertTriangle className="h-4 w-4 text-[#C85200] shrink-0 mt-0.5" />
                      <div className="space-y-1">
                        <p className="font-extrabold text-stone-900">{t.micBlockedTitle}</p>
                        <p className="text-[11px] leading-snug text-amber-950/90">
                          {t.micDeniedSteps}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-start gap-2">
                      <AlertTriangle className="h-4 w-4 text-[#C85200] shrink-0 mt-0.5" />
                      <p className="text-[11px] leading-snug font-medium">
                        {micIssue === 'no_speech'
                          ? t.micNoSpeech
                          : micIssue === 'hardware'
                          ? t.micHardwareIssue
                          : t.micNetworkIssue}
                      </p>
                    </div>
                  )}

                  {micRetryNotice && (
                    <p className="text-[11px] font-semibold text-[#C85200] bg-white/80 border border-amber-200 rounded-xl px-2.5 py-1.5 leading-snug">
                      {micRetryNotice}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                    {speechSupported && micIssue !== 'unsupported' && (
                      <button
                        type="button"
                        disabled={isProcessing}
                        onClick={handleRetryMicrophone}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#C85200] hover:bg-[#B04700] disabled:opacity-50 px-3 py-1.5 text-[11px] font-bold text-white shadow-xs transition"
                      >
                        <RefreshCw className="h-3 w-3" />
                        {t.micRetryButton}
                      </button>
                    )}
                    <p className="text-[10px] font-medium text-stone-600 leading-snug">
                      {t.micManualFallbackHint}
                    </p>
                  </div>
                </div>
              )}

              <button
                type="button"
                disabled={isProcessing || !noteInput.trim()}
                onClick={handleLocalFallbackParse}
                className="w-full rounded-xl border border-stone-200 bg-stone-50 hover:bg-stone-100 disabled:opacity-50 py-2 text-[11px] font-bold text-stone-600 transition"
              >
                Use Local Offline Catalog Matcher (Fallback)
              </button>
            </div>
          )}

          {/* Loading State */}
          {isProcessing && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 text-center space-y-1.5">
              <Loader2 className="h-7 w-7 animate-spin text-[#C85200] mx-auto" />
              <p className="text-xs font-extrabold text-stone-900">
                Extracting items &amp; normalizing units with Gemini AI...
              </p>
              <p className="text-[11px] text-stone-600">
                Checking Sinhala, Tamil, English, and Sri Lankan weights without inventing prices.
              </p>
            </div>
          )}

          {/* Error State with Graceful Fallback */}
          {errorMessage && (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900 space-y-2">
              <div className="flex items-start gap-2">
                <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
                <p className="leading-snug font-medium">{errorMessage}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                {type === 'camera' && lastImagePayloadRef.current && (
                  <button
                    type="button"
                    disabled={isProcessing}
                    onClick={handleRetryImageScan}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#C85200] hover:bg-[#B04700] disabled:opacity-50 px-2.5 py-1 text-[11px] font-bold text-white"
                  >
                    <RefreshCw className="h-3 w-3" />
                    Retry Scan
                  </button>
                )}
                {type === 'camera' && (
                  <button
                    type="button"
                    onClick={() => uploadInputRef.current?.click()}
                    className="inline-flex items-center gap-1 rounded-lg bg-white border border-rose-200 px-2.5 py-1 text-[11px] font-bold text-rose-800 hover:bg-rose-100"
                  >
                    <Upload className="h-3 w-3" />
                    Try Another Photo
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg bg-stone-900 px-2.5 py-1 text-[11px] font-bold text-white"
                >
                  Enter Manually Instead
                </button>
              </div>
            </div>
          )}

          {/* Warning Banner (Invalid image / Partial readability / Fallback notice) */}
          {warningMessage && (
            <div className="rounded-2xl border border-amber-300 bg-amber-50 p-3 space-y-2 text-xs text-amber-950">
              <div className="flex items-start gap-2">
                <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                <p className="leading-snug">{warningMessage}</p>
              </div>
              {type === 'camera' && lastImagePayloadRef.current && reviewItems.length === 0 && (
                <div className="flex items-center gap-2 pl-6">
                  <button
                    type="button"
                    disabled={isProcessing}
                    onClick={handleRetryImageScan}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#C85200] hover:bg-[#B04700] disabled:opacity-50 px-2.5 py-1 text-[11px] font-bold text-white"
                  >
                    <RefreshCw className="h-3 w-3" />
                    Retry Scan
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Responsible AI Review & Confirmation List */}
          {reviewItems.length > 0 && !isProcessing && (
            <div className="space-y-2.5">
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-black text-emerald-900">
                    <ShieldCheck className="h-4 w-4 text-emerald-700" />
                    <span>Review &amp; Confirm Extracted Items ({reviewItems.length})</span>
                  </div>
                  {detectedLanguages.length > 0 && (
                    <span className="text-[10px] font-bold bg-white border border-emerald-200 text-emerald-800 px-2 py-0.5 rounded-full">
                      {detectedLanguages.join(' · ')}
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-emerald-900/90 mt-1 leading-snug">
                  Verify names, quantities, and catalog matches before adding. Prices are never invented by AI.
                </p>
              </div>

              <div className="space-y-2">
                {reviewItems.map((item) => (
                  <div
                    key={item.tempId}
                    className={`rounded-2xl border p-3 space-y-2 transition ${
                      !item.selected
                        ? 'bg-stone-50 border-stone-200 opacity-55'
                        : item.needsConfirmation
                        ? 'bg-amber-50/40 border-amber-300'
                        : 'bg-white border-stone-200'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <label className="flex items-start gap-2 cursor-pointer flex-1 min-w-0">
                        <input
                          type="checkbox"
                          checked={item.selected}
                          onChange={(e) => updateReviewItem(item.tempId, { selected: e.target.checked })}
                          className="mt-1 h-4 w-4 accent-[#C85200] rounded"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-sm">{item.icon}</span>
                            <span className="text-[10px] font-bold text-stone-500">
                              Read: &ldquo;{item.rawText}&rdquo;
                            </span>
                            {item.detectedLanguage && (
                              <span className="text-[9px] font-bold bg-stone-100 text-stone-600 px-1.5 py-0.5 rounded">
                                {item.detectedLanguage}
                              </span>
                            )}
                          </div>
                        </div>
                      </label>

                      <div className="flex items-center gap-1 shrink-0">
                        {item.needsConfirmation ? (
                          <span className="text-[10px] font-extrabold bg-amber-100 text-amber-900 border border-amber-300 px-2 py-0.5 rounded-full">
                            Needs Check
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-0.5 text-[10px] font-extrabold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full">
                            <CheckCircle2 className="h-3 w-3" />
                            Matched
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            setReviewItems((prev) => prev.filter((r) => r.tempId !== item.tempId))
                          }
                          className="p-1 text-stone-400 hover:text-rose-600"
                          aria-label="Remove item"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Editable Name + Qty + Unit */}
                    <div className="grid grid-cols-12 gap-1.5">
                      <input
                        type="text"
                        value={item.name}
                        onChange={(e) =>
                          updateReviewItem(item.tempId, {
                            name: e.target.value,
                            needsConfirmation: false,
                          })
                        }
                        className="col-span-6 rounded-xl border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-bold text-stone-900 focus:border-[#C85200] focus:outline-none"
                        aria-label="Product name"
                      />
                      <input
                        type="number"
                        step="0.25"
                        min="0.1"
                        value={item.quantity}
                        onChange={(e) =>
                          updateReviewItem(item.tempId, {
                            quantity: Math.max(0.1, parseFloat(e.target.value) || 1),
                          })
                        }
                        className="col-span-3 rounded-xl border border-stone-300 bg-white px-2 py-1.5 text-xs font-bold text-stone-900 focus:border-[#C85200] focus:outline-none"
                        aria-label="Quantity"
                      />
                      <select
                        value={item.unit}
                        onChange={(e) => updateReviewItem(item.tempId, { unit: e.target.value })}
                        className="col-span-3 rounded-xl border border-stone-300 bg-white px-1.5 py-1.5 text-xs font-bold text-stone-900 focus:border-[#C85200] focus:outline-none"
                        aria-label="Unit"
                      >
                        {ALLOWED_UNITS.map((u) => (
                          <option key={u} value={u}>
                            {u}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Catalog Match Selector */}
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-bold text-stone-500 shrink-0">Catalog:</span>
                      <select
                        value={item.catalogId}
                        onChange={(e) => handleCatalogPick(item.tempId, e.target.value)}
                        className="flex-1 rounded-lg border border-stone-200 bg-[#FAF9F5] px-2 py-1 text-[11px] font-semibold text-stone-700 focus:border-[#C85200] focus:outline-none"
                      >
                        <option value="">Custom item (unmatched — prices marked missing)</option>
                        {PRODUCT_CATALOG.map((cat) => (
                          <option key={cat.id} value={cat.id}>
                            {cat.icon} {cat.canonicalName} ({cat.category})
                          </option>
                        ))}
                      </select>
                    </div>

                    {item.reason && (
                      <p className="text-[10px] text-amber-900 bg-amber-100/70 rounded-lg px-2 py-1 leading-snug">
                        {item.reason}
                      </p>
                    )}
                  </div>
                ))}
              </div>

              {uncertainCount > 0 && (
                <label className="flex items-start gap-2 rounded-xl bg-amber-50 border border-amber-200 p-2.5 text-[11px] text-amber-950 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={hasReviewed}
                    onChange={(e) => setHasReviewed(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-[#C85200]"
                  />
                  <span>
                    I have reviewed the {uncertainCount} flagged item{uncertainCount > 1 ? 's' : ''} and confirmed their quantities/matches.
                  </span>
                </label>
              )}
            </div>
          )}
        </div>

        {/* Footer Confirm Action */}
        {reviewItems.length > 0 && !isProcessing && (
          <div className="p-4 border-t border-stone-100 bg-white shrink-0 space-y-2">
            {lastReceiptPayload && onOpenReceiptPriceReview && (
              <button
                type="button"
                onClick={() => {
                  onOpenReceiptPriceReview(lastReceiptPayload);
                  onClose();
                }}
                className="w-full flex items-center justify-center gap-2 rounded-2xl bg-[#143B2A] hover:bg-[#0f2e20] py-2.5 text-xs font-extrabold text-white shadow-xs transition active:scale-[0.98]"
              >
                <Receipt className="h-3.5 w-3.5 text-emerald-300" />
                <span>
                  Review &amp; Submit Receipt Prices
                  {lastReceiptPayload.receiptStoreName ? ` (${lastReceiptPayload.receiptStoreName})` : ''}
                </span>
              </button>
            )}
            <button
              type="button"
              disabled={selectedCount === 0 || (uncertainCount > 0 && !hasReviewed)}
              onClick={handleConfirmAndAdd}
              className="w-full flex items-center justify-center gap-2 rounded-2xl bg-[#C85200] hover:bg-[#B04700] disabled:bg-stone-300 disabled:text-stone-500 py-3.5 text-sm font-black text-white shadow-md transition active:scale-[0.98]"
            >
              <Check className="h-4 w-4" />
              <span>Confirm &amp; Add {selectedCount} Item{selectedCount === 1 ? '' : 's'} to List</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
