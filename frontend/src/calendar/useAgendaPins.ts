import { useCallback, useEffect, useRef, useState } from "react";
import { apiClient } from "@/api/client";
import type { Pin, PinTarget } from "@/api/types";

export function matchesPin(pin: Pin, target: PinTarget): boolean {
  if (pin.kind !== target.kind) return false;
  return target.kind === "holiday" ? pin.date === target.date : pin.target_id === target.target_id;
}

export function useAgendaPins(authenticated: boolean, today: string) {
  const [pins, setPins] = useState<Pin[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const request = useRef(0);
  const mutation = useRef(0);
  const busy = useRef(false);

  const refresh = useCallback(async () => {
    if (!authenticated || busy.current) return;
    const version = ++request.current;
    try {
      const active = await apiClient.listPins();
      if (version === request.current) setPins(active);
    } catch {
      // The calendar remains usable when pins already saved cannot be retrieved.
    }
  }, [authenticated]);

  useEffect(() => {
    if (authenticated) {
      window.addEventListener("focus", refresh);
    } else {
      setPins([]);
      setSaveFailed(false);
      setIsSaving(false);
      busy.current = false;
    }
    return () => {
      request.current += 1;
      window.removeEventListener("focus", refresh);
    };
  }, [authenticated, refresh]);

  useEffect(() => () => { mutation.current += 1; }, [authenticated]);
  useEffect(() => { void refresh(); }, [today, refresh]);

  async function changePin(target: PinTarget | Pin, saved?: Pin) {
    if (!authenticated || busy.current) return;
    const pinToRemove = "id" in target ? target : saved;
    const canAdd = !("id" in target) && target.date > today;
    if (!pinToRemove && !canAdd) return;
    request.current += 1;
    const version = ++mutation.current;
    busy.current = true;
    setIsSaving(true);
    setSaveFailed(false);
    try {
      if (pinToRemove) {
        await apiClient.deletePin(pinToRemove.id);
        if (version === mutation.current) setPins(current => current.filter(pin => pin.id !== pinToRemove.id));
      } else if (!("id" in target)) {
        const pin = await apiClient.createPin(target);
        if (version === mutation.current) setPins(current => [...current.filter(item => !matchesPin(item, target)), pin]);
      }
    } catch {
      if (version === mutation.current) setSaveFailed(true);
    } finally {
      if (version === mutation.current) {
        busy.current = false;
        setIsSaving(false);
      }
    }
  }

  const active = authenticated
    ? pins.filter(pin => pin.date >= today).sort((left, right) => left.date.localeCompare(right.date))
    : [];
  return { pins: active, isSaving, saveFailed, changePin, refresh };
}
