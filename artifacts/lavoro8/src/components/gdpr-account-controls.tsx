import { useState } from "react";
import { useAuth } from "@clerk/react";
import { Download, Trash2, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { apiUrl, isNativeApp } from "@/lib/native";
import { Filesystem, Directory, Encoding } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";

/**
 * Real GDPR Account Controls wired to GET /api/me/export and DELETE /api/me.
 * Displays honest error messages and any partial cleanup warnings[] returned by the API.
 */
export function GdprAccountControls() {
  const { getToken, signOut } = useAuth();
  const [exporting, setExporting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);

  async function handleExport() {
    setError(null);
    setExporting(true);
    try {
      const token = await getToken();
      const res = await fetch(apiUrl("/api/me/export"), {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data?.error || `Export failed (HTTP ${res.status}).`);
        return;
      }
      const data = await res.json();
      const jsonText = JSON.stringify(data, null, 2);
      const fileName = `lavoro8-gdpr-export-${new Date().toISOString().slice(0, 10)}.json`;
      if (isNativeApp()) {
        const written = await Filesystem.writeFile({
          path: fileName,
          data: jsonText,
          directory: Directory.Cache,
          encoding: Encoding.UTF8,
        });
        await Share.share({
          title: "Lavoro8 GDPR Export",
          url: written.uri,
        });
        return;
      }
      const blob = new Blob([jsonText], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = fileName;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      setError("Network error while exporting account data.");
    } finally {
      setExporting(false);
    }
  }

  async function handleDelete() {
    const confirmed = window.confirm(
      "Permanently delete your account, profile, saved jobs, applications, and private CV files? This action cannot be undone.",
    );
    if (!confirmed) return;

    setError(null);
    setWarnings([]);
    setDeleting(true);
    try {
      const token = await getToken();
      const res = await fetch(apiUrl("/api/me"), {
        method: "DELETE",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error || `Account deletion failed (HTTP ${res.status}).`);
        return;
      }
      if (Array.isArray(data?.warnings) && data.warnings.length > 0) {
        setWarnings(data.warnings);
      }
      await signOut();
    } catch {
      setError("Network error while deleting account.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-3 rounded-xl border p-4 bg-card">
      <div>
        <h4 className="font-semibold text-sm">GDPR Data & Account</h4>
        <p className="text-xs text-muted-foreground mt-0.5">
          Download a copy of your stored data or permanently delete your account.
        </p>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-2.5 text-xs text-destructive">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {warnings.length > 0 && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-800 space-y-1">
          <p className="font-semibold">Account deleted with warnings:</p>
          <ul className="list-disc pl-4">
            {warnings.map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" size="sm" onClick={handleExport} disabled={exporting} className="gap-1.5">
          <Download className="w-3.5 h-3.5" />
          {exporting ? "Exporting..." : "Export My Data (JSON)"}
        </Button>
        <Button type="button" variant="destructive" size="sm" onClick={handleDelete} disabled={deleting} className="gap-1.5">
          <Trash2 className="w-3.5 h-3.5" />
          {deleting ? "Deleting..." : "Delete Account"}
        </Button>
      </div>
    </div>
  );
}
