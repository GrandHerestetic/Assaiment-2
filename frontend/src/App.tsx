import {
  type ChangeEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import './App.css'

type UploadState = 'idle' | 'uploading' | 'success' | 'error'

type DiagnosisPayload = {
  prediction?: string
  label?: string
  disease?: string
  status?: string
  confidence?: number
  probability?: number
  score?: number
  details?: string
  description?: string
  suggestions?: string[]
  recommendations?: string[]
  [key: string]: unknown
}

const API_ENDPOINT =
  import.meta.env.VITE_API_ENDPOINT ?? 'http://localhost:8000/api/diagnose'

const confidenceFormat = new Intl.NumberFormat(undefined, {
  style: 'percent',
  maximumFractionDigits: 1,
})

function App() {
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [notes, setNotes] = useState('')
  const [status, setStatus] = useState<UploadState>('idle')
  const [result, setResult] = useState<DiagnosisPayload | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [endpoint, setEndpoint] = useState(API_ENDPOINT)
  const inputRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    return () => {
      if (preview) {
        URL.revokeObjectURL(preview)
      }
    }
  }, [preview])

  const primaryLabel = useMemo(() => {
    if (!result) return null
    return (
      result.prediction ??
      result.label ??
      result.disease ??
      result.status ??
      null
    )
  }, [result])

  const confidenceValue = useMemo(() => {
    if (!result) return null
    const value =
      result.confidence ?? result.probability ?? result.score ?? undefined
    return typeof value === 'number' ? Math.min(Math.max(value, 0), 1) : null
  }, [result])

  const suggestions = useMemo<string[]>(() => {
    if (!result) return []
    if (Array.isArray(result.suggestions)) return result.suggestions
    if (Array.isArray(result.recommendations)) return result.recommendations
    return []
  }, [result])

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const selected = event.target.files?.[0]
    setResult(null)
    setError(null)

    if (!selected) {
      setFile(null)
      setPreview(null)
      return
    }

    if (!selected.type.startsWith('image/')) {
      setError('Пожалуйста, выберите файл изображения.')
      event.target.value = ''
      return
    }

    setFile(selected)
    const nextPreview = URL.createObjectURL(selected)
    setPreview(nextPreview)
  }

  const resetSelection = () => {
    setFile(null)
    setPreview(null)
    setResult(null)
    setError(null)
    if (inputRef.current) {
      inputRef.current.value = ''
    }
  }

  const handleSubmit = async () => {
    if (!file) {
      setError('Сначала загрузите изображение листа.')
      return
    }

    setStatus('uploading')
    setError(null)

    try {
      const formData = new FormData()
      formData.append('file', file)
      if (notes.trim()) {
        formData.append('notes', notes.trim())
      }

      const response = await fetch(endpoint, {
        method: 'POST',
        body: formData,
      })

      if (!response.ok) {
        const message = await response.text()
        throw new Error(
          message || `Сервер вернул ошибку: ${response.status}`,
        )
      }

      const payload: DiagnosisPayload = await response.json()
      setResult(payload)
      setStatus('success')
    } catch (submissionError) {
      setStatus('error')
      setResult(null)
      setError(
        submissionError instanceof Error
          ? submissionError.message
          : 'Не удалось получить ответ от сервера.',
      )
    }
  }

  return (
    <div className="layout">
      <header>
        <div>
          <p className="eyebrow">Leaf Health Assistant</p>
          <h1>Загрузка листа для диагностики болезней</h1>
          <p className="subtitle">
            Выберите фотографию листа растения и отправьте её на ваш бэкенд,
            чтобы получить вероятный диагноз и рекомендации по дальнейшим
            шагам.
          </p>
        </div>
        <div className="endpoint">
          <label htmlFor="endpoint">Endpoint API</label>
          <input
            id="endpoint"
            value={endpoint}
            onChange={(event) => setEndpoint(event.target.value)}
            spellCheck={false}
          />
        </div>
      </header>

      <main className="panel-grid">
        <section className="card upload-card">
          <div className="dropzone">
            <input
              ref={inputRef}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
            />
            {preview ? (
              <img src={preview} alt="Предпросмотр листа" />
            ) : (
              <p>
                Перетащите сюда файл или{' '}
                <span className="linklike">выберите его</span>
              </p>
            )}
          </div>

          <textarea
            placeholder="Дополнительные заметки (название сорта, участок, симптомы и т.д.)"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
          />

          <div className="actions">
            <button className="secondary" type="button" onClick={resetSelection}>
              Очистить
            </button>
            <button
              className="primary"
              type="button"
              onClick={handleSubmit}
              disabled={status === 'uploading'}
            >
              {status === 'uploading' ? 'Отправка...' : 'Проанализировать'}
            </button>
          </div>

          {error && <p className="alert error">{error}</p>}
          {status === 'success' && (
            <p className="alert success">Изображение успешно отправлено.</p>
          )}
        </section>

        <section className="card result-card">
          <h2>Результаты диагностики</h2>

          {!result && status === 'idle' && (
            <p className="muted">
              После загрузки изображения здесь появится детальная информация о
              диагнозе.
            </p>
          )}

          {status === 'uploading' && (
            <div className="loader">
              <span className="spinner" />
              <p>Идёт анализ изображения...</p>
            </div>
          )}

          {result ? (
            <>
              <div className="diagnosis">
                <div>
                  <p className="eyebrow">Предположительный диагноз</p>
                  <p className="diagnosis-label">
                    {primaryLabel ?? 'Неизвестно'}
                  </p>
                </div>
                {confidenceValue !== null && (
                  <p className="confidence">
                    Уверенность{' '}
                    <strong>{confidenceFormat.format(confidenceValue)}</strong>
                  </p>
                )}
              </div>

              {(result.details || result.description) && (
                <div className="details">
                  <p>{result.details ?? result.description}</p>
                </div>
              )}

              {suggestions.length > 0 && (
                <div>
                  <p className="eyebrow">Рекомендации</p>
                  <ul>
                    {suggestions.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}

              <details className="raw-json">
                <summary>Показать полный ответ API</summary>
                <pre>{JSON.stringify(result, null, 2)}</pre>
              </details>
            </>
          ) : null}
        </section>
      </main>
    </div>
  )
}

export default App
