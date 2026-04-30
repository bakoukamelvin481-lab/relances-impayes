'use client'
import { useState, useCallback } from 'react'
import { useDropzone } from 'react-dropzone'
import { Button } from '@/components/ui/button'
import { toast } from 'sonner'
import type { ImportResult } from '@/lib/queries/useFactures'

interface Props {
  onImport: (file: File) => Promise<ImportResult>
  loading: boolean
}

export function CsvUpload({ onImport, loading }: Props) {
  const [preview, setPreview] = useState<{ file: File; lines: number } | null>(null)
  const [result, setResult] = useState<ImportResult | null>(null)

  const onDrop = useCallback((acceptedFiles: File[]) => {
    const file = acceptedFiles[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = (e) => {
      const text = e.target?.result as string
      const lines = text.split('\n').filter(l => l.trim()).length - 1
      setPreview({ file, lines })
      setResult(null)
    }
    reader.readAsText(file)
  }, [])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'text/csv': ['.csv'] },
    maxFiles: 1,
  })

  async function handleConfirm() {
    if (!preview) return
    try {
      const res = await onImport(preview.file)
      setResult(res)
      setPreview(null)
      if (res.errors.length === 0) {
        toast.success(`${res.imported} factures importées avec succès.`)
      } else {
        toast.warning(`${res.imported} importées, ${res.errors.length} erreurs.`)
      }
    } catch {
      toast.error("Erreur lors de l'import CSV.")
    }
  }

  return (
    <div className="space-y-3">
      <div
        {...getRootProps()}
        className={`border-2 border-dashed rounded-lg p-6 text-center cursor-pointer transition-colors ${
          isDragActive ? 'border-blue-500 bg-blue-50' : 'border-slate-300 hover:border-slate-400'
        }`}
      >
        <input {...getInputProps()} />
        <p className="text-sm text-muted-foreground">
          {isDragActive
            ? 'Déposez le fichier ici…'
            : 'Glissez un fichier CSV ou cliquez pour sélectionner'}
        </p>
        <p className="text-xs text-muted-foreground mt-1">
          Colonnes requises : numero, client_nom, client_email, montant, date_emission, date_echeance
        </p>
      </div>

      {preview && (
        <div className="flex items-center gap-3 p-3 bg-slate-50 rounded-lg border text-sm">
          <span className="font-medium">{preview.file.name}</span>
          <span className="text-muted-foreground">{preview.lines} lignes détectées</span>
          <Button size="sm" onClick={handleConfirm} disabled={loading}>
            {loading ? 'Import…' : "Confirmer l'import"}
          </Button>
          <Button size="sm" variant="outline" onClick={() => setPreview(null)}>
            Annuler
          </Button>
        </div>
      )}

      {result && result.errors.length > 0 && (
        <div className="space-y-1">
          <p className="text-sm font-medium text-destructive">Erreurs d&apos;import :</p>
          {result.errors.map((err, i) => (
            <p key={i} className="text-xs text-destructive bg-red-50 px-3 py-1 rounded">
              {err}
            </p>
          ))}
        </div>
      )}
    </div>
  )
}
