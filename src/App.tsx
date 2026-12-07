import { useState } from 'react';
import { toast } from 'sonner';
import { ContentForms } from '@/components/content-forms';
import { Header } from '@/components/header';
import { HistoryDialog } from '@/components/history-dialog';
import { PreviewDock } from '@/components/preview-dock';
import { StylePanel } from '@/components/style-panel';
import { Toaster } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { useQrStudio } from '@/hooks/use-qr-studio';
import { useTheme } from '@/hooks/use-theme';

export function App() {
  const { resolvedTheme, toggleTheme } = useTheme();
  const studio = useQrStudio();
  const [historyOpen, setHistoryOpen] = useState(false);

  const handleReset = () => {
    const undo = studio.resetStudio();
    toast('Studio reset to defaults.', {
      action: {
        label: 'Undo',
        onClick: () => {
          undo();
          toast.success('Restored previous QR configuration.');
        },
      },
    });
  };

  return (
    <TooltipProvider delayDuration={150}>
      <div className="min-h-screen bg-background text-foreground">
        <Header
          historyCount={studio.history.length}
          resolvedTheme={resolvedTheme}
          onOpenHistory={() => setHistoryOpen(true)}
          onReset={handleReset}
          onToggleTheme={toggleTheme}
        />

        <main className="mx-auto max-w-[1280px] px-4 py-6 sm:px-6">
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.95fr)]">
            <div className="order-last space-y-5 lg:order-first">
              <ContentForms
                activeType={studio.activeType}
                content={studio.currentContent}
                encodedPayload={studio.encodedPayload}
                onTypeChange={studio.setActiveType}
                onUpdateContent={studio.updateCurrentContent}
              />

              <StylePanel
                style={studio.style}
                presets={studio.presets}
                activePresetId={studio.activePresetId}
                onSelectPreset={studio.selectPreset}
                onUpdateStyle={(updater) => studio.updateStyle(updater)}
                onSelectFrameType={studio.selectFrameType}
                onSwapColors={studio.swapColors}
              />
            </div>

            <div className="order-first lg:order-last lg:sticky lg:top-20">
              <PreviewDock
                activeType={studio.activeType}
                style={studio.style}
                encodedPayload={studio.encodedPayload}
                matrixResult={studio.matrixResult}
                currentSvg={studio.currentSvg}
                lastValidSvg={studio.lastValidSvg}
                scannability={studio.scannability}
                onRecordExport={studio.recordExportHistory}
              />
            </div>
          </div>
        </main>

        <HistoryDialog
          open={historyOpen}
          onOpenChange={setHistoryOpen}
          items={studio.history}
          onLoadItem={(item) => {
            studio.loadFromHistory(item);
            toast.success(`Loaded "${item.label}" from local history.`);
          }}
          onDeleteItem={studio.deleteHistoryEntry}
          onClearAll={studio.clearAllHistory}
        />

        <Toaster theme={resolvedTheme} richColors position="bottom-right" />
      </div>
    </TooltipProvider>
  );
}

export default App;
