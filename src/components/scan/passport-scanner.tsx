"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Camera, CameraOff, Keyboard, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { normalizePassportNumber } from "@/lib/utils";

interface PassportScannerProps {
  onScan: (passportNumber: string) => void;
  placeholder?: string;
  submitLabel?: string;
  disabled?: boolean;
}

export function PassportScanner({
  onScan,
  placeholder = "OVT26-00001",
  submitLabel = "Lookup",
  disabled = false,
}: PassportScannerProps) {
  const scannerId = useId().replace(/:/g, "");
  const elementId = `qr-reader-${scannerId}`;
  const scannerRef = useRef<{ stop: () => Promise<void>; clear: () => void } | null>(null);
  const isRunningRef = useRef(false);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [manualValue, setManualValue] = useState("");

  async function safeStopScanner() {
    const qr = scannerRef.current;
    scannerRef.current = null;
    const wasRunning = isRunningRef.current;
    isRunningRef.current = false;
    setCameraActive(false);

    if (!qr || !wasRunning) return;
    try {
      await qr.stop();
    } catch {
      // Ignore if already stopped or not running
    }
    try {
      qr.clear();
    } catch {
      // Ignore clear errors
    }
  }

  useEffect(() => {
    return () => {
      safeStopScanner();
    };
  }, []);

  async function startCamera() {
    setCameraError(null);
    try {
      const { Html5Qrcode } = await import("html5-qrcode");
      const qr = new Html5Qrcode(elementId);
      scannerRef.current = qr;
      setCameraActive(true);

      await qr.start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 220, height: 220 } },
        (decodedText) => {
          const normalized = normalizePassportNumber(decodedText);
          if (normalized) {
            setManualValue(normalized);
            safeStopScanner();
            onScan(normalized);
          }
        },
        () => {
          // Ignore per-frame decode misses
        }
      );
      isRunningRef.current = true;
    } catch (err) {
      isRunningRef.current = false;
      scannerRef.current = null;
      setCameraActive(false);
      setCameraError(
        err instanceof Error
          ? err.message
          : "Camera unavailable. Use manual passport entry below."
      );
    }
  }

  function handleManualSubmit(e: React.FormEvent) {
    e.preventDefault();
    const normalized = normalizePassportNumber(manualValue);
    if (!normalized) return;
    onScan(normalized);
  }

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-200 bg-slate-950/5 p-3">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-medium text-slate-600 flex items-center gap-1.5">
            <Camera className="h-3.5 w-3.5" />
            QR Camera Scanner
          </span>
          {cameraActive ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={safeStopScanner}
            >
              <CameraOff className="h-3.5 w-3.5" />
              <span>Stop Camera</span>
            </Button>
          ) : (
            <Button
              type="button"
              size="sm"
              variant="default"
              onClick={startCamera}
              disabled={disabled}
            >
              <Camera className="h-3.5 w-3.5" />
              <span>Start Camera</span>
            </Button>
          )}
        </div>

        <div
          id={elementId}
          className={
            cameraActive
              ? "w-full overflow-hidden rounded-lg bg-black min-h-[240px]"
              : "hidden"
          }
        />

        {!cameraActive && !cameraError && (
          <p className="text-xs text-slate-500 py-4 text-center">
            Tap &ldquo;Start Camera&rdquo; to scan a physical passport QR, or enter the Passport Number manually below.
          </p>
        )}

        {cameraError && (
          <p className="text-xs text-red-600 py-2">{cameraError}</p>
        )}
      </div>

      <form onSubmit={handleManualSubmit} className="space-y-1.5">
        <label className="text-xs font-medium text-slate-600 flex items-center gap-1.5">
          <Keyboard className="h-3.5 w-3.5" />
          Manual Passport Number
        </label>
        <div className="flex gap-2">
          <Input
            placeholder={placeholder}
            value={manualValue}
            onChange={(e) => setManualValue(e.target.value)}
            disabled={disabled}
            className="uppercase"
          />
          <Button type="submit" disabled={disabled || !manualValue.trim()}>
            <Search className="h-4 w-4" />
            <span>{submitLabel}</span>
          </Button>
        </div>
      </form>
    </div>
  );
}
