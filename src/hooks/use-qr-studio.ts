import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { buildQrMatrix } from '@/lib/qr/matrix';
import {
  createDefaultDrafts,
  encodeQrPayload,
  summarizeContentLabel,
} from '@/lib/qr/payloads';
import {
  applyPresetToStyle,
  createDefaultStyle,
  DEFAULT_PRESET_ID,
  QR_PRESETS,
} from '@/lib/qr/presets';
import { renderQrSvg } from '@/lib/qr/render-svg';
import { analyzeScannability } from '@/lib/qr/scannability';
import {
  clearHistory,
  deleteHistoryItem,
  loadHistory,
  saveHistoryItem,
} from '@/lib/qr/storage';
import type {
  FrameStyle,
  HistoryItem,
  QrContentInput,
  QrContentType,
  QrPreset,
  QrStyleConfig,
} from '@/lib/qr/types';

interface StudioSnapshot {
  activeType: QrContentType;
  draftsByType: Record<QrContentType, QrContentInput>;
  style: QrStyleConfig;
  activePresetId: string | null;
}

export function useQrStudio() {
  const [activeType, setActiveType] = useState<QrContentType>('url');
  const [draftsByType, setDraftsByType] =
    useState<Record<QrContentType, QrContentInput>>(createDefaultDrafts);
  const [style, setStyle] = useState<QrStyleConfig>(createDefaultStyle);
  const [activePresetId, setActivePresetId] = useState<string | null>(
    DEFAULT_PRESET_ID,
  );
  const [history, setHistory] = useState<HistoryItem[]>(loadHistory);
  const [lastValidSvg, setLastValidSvg] = useState<string>('');

  const currentContent = draftsByType[activeType];

  const encodedPayload = useMemo(
    () => encodeQrPayload(currentContent),
    [currentContent],
  );

  const matrixResult = useMemo(() => {
    if (!encodedPayload.ok) return null;
    return buildQrMatrix(encodedPayload.payload, style.ecLevel, style.logo);
  }, [encodedPayload, style.ecLevel, style.logo]);

  const currentSvg = useMemo(() => {
    if (!matrixResult || !matrixResult.ok) return null;
    return renderQrSvg(matrixResult, style);
  }, [matrixResult, style]);

  const lastValidSvgRef = useRef<string>('');
  useEffect(() => {
    if (currentSvg) {
      lastValidSvgRef.current = currentSvg;
      setLastValidSvg(currentSvg);
    }
  }, [currentSvg]);

  const scannability = useMemo(() => {
    const payloadError = !encodedPayload.ok
      ? encodedPayload.message
      : matrixResult && !matrixResult.ok
        ? matrixResult.message
        : undefined;
    const version = matrixResult && matrixResult.ok ? matrixResult.version : 2;
    const effectiveEc = style.logo ? 'H' : style.ecLevel;
    return analyzeScannability({
      style,
      version,
      effectiveEc,
      payloadError,
    });
  }, [encodedPayload, matrixResult, style]);

  const updateCurrentContent = useCallback(
    <T extends QrContentInput>(updater: (prev: T) => T) => {
      setDraftsByType((prev) => ({
        ...prev,
        [activeType]: updater(prev[activeType] as T),
      }));
    },
    [activeType],
  );

  const updateStyle = useCallback(
    (updater: (prev: QrStyleConfig) => QrStyleConfig, clearPreset = true) => {
      setStyle((prev) => updater(prev));
      if (clearPreset) {
        setActivePresetId(null);
      }
    },
    [],
  );

  const selectPreset = useCallback((preset: QrPreset) => {
    setStyle((prev) => applyPresetToStyle(prev, preset));
    setActivePresetId(preset.id);
  }, []);

  const selectFrameType = useCallback((nextType: FrameStyle) => {
    setStyle((prev) => {
      const shouldDefaultText =
        prev.frame.type === 'none' &&
        nextType !== 'none' &&
        prev.frame.text.trim() === '';
      return {
        ...prev,
        frame: {
          ...prev.frame,
          type: nextType,
          text: shouldDefaultText ? 'Scan me' : prev.frame.text,
        },
      };
    });
    setActivePresetId(null);
  }, []);

  const swapColors = useCallback(() => {
    setStyle((prev) => ({
      ...prev,
      fgColor: prev.bgColor,
      bgColor: prev.fgColor,
    }));
    setActivePresetId(null);
  }, []);

  const recordExportHistory = useCallback(() => {
    const label = summarizeContentLabel(currentContent);
    const updated = saveHistoryItem({
      label,
      content: currentContent,
      style,
    });
    setHistory(updated);
  }, [currentContent, style]);

  const loadFromHistory = useCallback((item: HistoryItem) => {
    setActiveType(item.content.type);
    setDraftsByType((prev) => ({
      ...prev,
      [item.content.type]: item.content,
    }));
    setStyle({
      ...item.style,
      frame: { ...item.style.frame },
      logo: item.style.logo ? { ...item.style.logo } : null,
    });
    setActivePresetId(null);
  }, []);

  const deleteHistoryEntry = useCallback((id: string) => {
    setHistory(deleteHistoryItem(id));
  }, []);

  const clearAllHistory = useCallback(() => {
    setHistory(clearHistory());
  }, []);

  const resetStudio = useCallback((): (() => void) => {
    const snapshot: StudioSnapshot = {
      activeType,
      draftsByType: JSON.parse(
        JSON.stringify(draftsByType),
      ) as Record<QrContentType, QrContentInput>,
      style: {
        ...style,
        frame: { ...style.frame },
        logo: style.logo ? { ...style.logo } : null,
      },
      activePresetId,
    };

    setActiveType('url');
    setDraftsByType(createDefaultDrafts());
    setStyle(createDefaultStyle());
    setActivePresetId(DEFAULT_PRESET_ID);

    return () => {
      setActiveType(snapshot.activeType);
      setDraftsByType(snapshot.draftsByType);
      setStyle(snapshot.style);
      setActivePresetId(snapshot.activePresetId);
    };
  }, [activeType, draftsByType, style, activePresetId]);

  return {
    activeType,
    setActiveType,
    draftsByType,
    currentContent,
    updateCurrentContent,
    style,
    updateStyle,
    selectPreset,
    selectFrameType,
    swapColors,
    activePresetId,
    presets: QR_PRESETS,
    encodedPayload,
    matrixResult,
    currentSvg,
    lastValidSvg: lastValidSvg || lastValidSvgRef.current,
    scannability,
    history,
    recordExportHistory,
    loadFromHistory,
    deleteHistoryEntry,
    clearAllHistory,
    resetStudio,
  };
}
