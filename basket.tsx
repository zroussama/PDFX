import { useRef, useState, type DragEvent } from "react";

type IngestedFile = {
  id: string;
  name: string;
  size: number;
  kind: "PDF" | "IMG" | "FILE";
};

const formatSize = (bytes: number) => {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
};

const getKind = (file: File): IngestedFile["kind"] => {
  if (file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")) return "PDF";
  if (file.type.startsWith("image/")) return "IMG";
  return "FILE";
};

function UploadIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 16V4m0 0L7.5 8.5M12 4l4.5 4.5M5 14.5v3.25A2.25 2.25 0 0 0 7.25 20h9.5A2.25 2.25 0 0 0 19 17.75V14.5" />
    </svg>
  );
}

function FileGlyph({ kind }: { kind: IngestedFile["kind"] }) {
  return (
    <div className={`file-glyph file-glyph--${kind.toLowerCase()}`} aria-hidden="true">
      <svg viewBox="0 0 40 48">
        <path d="M4 1h22l10 10v34a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V3a2 2 0 0 1 2-2Z" />
        <path d="M26 1v10h10" />
        <path className="glyph-line" d="M9 20h18M9 27h18M9 34h11" />
      </svg>
      <span>{kind}</span>
    </div>
  );
}

function Hoop() {
  return (
    <div className="hoop" aria-hidden="true">
      <div className="rim-mount" />
      <svg className="net" viewBox="0 0 240 135" preserveAspectRatio="none">
        <path d="M8 8h224L194 127H46L8 8Z" />
        <path d="M38 9l28 118M73 9l22 118M108 9l12 118M143 9l-12 118M178 9l-28 118M212 9l-48 118" />
        <path d="M20 44h200M31 82h178" />
      </svg>
      <div className="rim rim--back" />
      <div className="rim rim--front" />
    </div>
  );
}

export default function App() {
  const inputRef = useRef<HTMLInputElement>(null);
  const dragDepth = useRef(0);
  const [files, setFiles] = useState<IngestedFile[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [isScoring, setIsScoring] = useState(false);
  const [shotName, setShotName] = useState("document.pdf");

  const totalBytes = files.reduce((sum, file) => sum + file.size, 0);

  const launchShot = (nextFiles: IngestedFile[]) => {
    if (!nextFiles.length) return;
    setShotName(nextFiles[0].name);
    setIsScoring(false);
    requestAnimationFrame(() => setIsScoring(true));

    window.setTimeout(() => {
      setFiles((current) => [...current, ...nextFiles]);
    }, 720);
    window.setTimeout(() => setIsScoring(false), 1450);
  };

  const ingest = (incoming: File[]) => {
    const accepted = incoming.filter(
      (file) =>
        file.type === "application/pdf" ||
        file.type.startsWith("image/") ||
        file.name.toLowerCase().endsWith(".pdf"),
    );
    launchShot(
      accepted.map((file, index) => ({
        id: `${file.name}-${file.lastModified}-${index}-${crypto.randomUUID()}`,
        name: file.name,
        size: file.size,
        kind: getKind(file),
      })),
    );
  };

  const takeDemoShot = () => {
    launchShot([
      {
        id: `demo-${crypto.randomUUID()}`,
        name: "PDFX-demo.pdf",
        size: 2.4 * 1024 * 1024,
        kind: "PDF",
      },
    ]);
  };

  const handleDragEnter = (event: DragEvent<HTMLElement>) => {
    event.preventDefault();
    dragDepth.current += 1;
    setIsDragging(true);
  };

  const handleDragLeave = (event: DragEvent<HTMLElement>) => {
    event.preventDefault();
    dragDepth.current -= 1;
    if (dragDepth.current <= 0) {
      dragDepth.current = 0;
      setIsDragging(false);
    }
  };

  const handleDrop = (event: DragEvent<HTMLElement>) => {
    event.preventDefault();
    dragDepth.current = 0;
    setIsDragging(false);
    ingest(Array.from(event.dataTransfer.files));
  };

  return (
    <main
      className={`app-shell ${isDragging ? "is-dragging" : ""} ${isScoring ? "is-scoring" : ""}`}
      onDragEnter={handleDragEnter}
      onDragOver={(event) => event.preventDefault()}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <div className="ambient ambient--one" />
      <div className="ambient ambient--two" />

      <header className="topbar">
        <a className="brand" href="#" aria-label="PDFX home">
          <span className="brand-mark">P</span>
          <span>PDFX</span>
        </a>
        <p className="tagline">PDFs. Without Limits.</p>
        <div className="local-badge">
          <span />
          100% LOCAL
        </div>
      </header>

      <section className="workspace">
        <div className="intro">
          <div>
            <p className="eyebrow">BACKBOARD DROPZONE</p>
            <h1>Take your shot.</h1>
            <p className="lede">Drop PDFs, images, or folders. Everything stays on your device.</p>
          </div>
          <button className="reset-button" type="button" onClick={() => setFiles([])} disabled={!files.length}>
            Reset
          </button>
        </div>

        <section className="court" aria-label="File upload dropzone">
          <div className="scoreboard" aria-live="polite">
            <div className="score-unit">
              <span>FILES SCORED</span>
              <strong>{String(files.length).padStart(2, "0")}/{String(files.length).padStart(2, "0")}</strong>
            </div>
            <div className="score-divider" />
            <div className="score-unit score-unit--right">
              <span>TOTAL SIZE</span>
              <strong>{(totalBytes / 1024 / 1024).toFixed(1)} <small>MB</small></strong>
            </div>
          </div>

          <button
            className="backboard"
            type="button"
            onClick={() => inputRef.current?.click()}
            aria-label="Browse files or drop files here"
          >
            <span className="backboard-corner backboard-corner--tl" />
            <span className="backboard-corner backboard-corner--tr" />
            <span className="backboard-corner backboard-corner--bl" />
            <span className="backboard-corner backboard-corner--br" />
            <span className="upload-icon"><UploadIcon /></span>
            <span className="drop-title">{isDragging ? "Release to score" : "Drop files here"}</span>
            <span className="drop-copy">{isDragging ? "Aim locked · rim is ready" : "PDF, JPG, PNG, WEBP or folder"}</span>
            <span className="target-box" />
          </button>

          <div className="trajectory" aria-hidden="true">
            {Array.from({ length: 8 }).map((_, index) => <i key={index} />)}
          </div>

          <Hoop />
          <div className="impact-wave" aria-hidden="true">
            <i />
            <i />
            <i />
          </div>

          {isScoring && (
            <div className="flying-file" aria-hidden="true">
              <FileGlyph kind={shotName.toLowerCase().endsWith(".pdf") ? "PDF" : "IMG"} />
              <span>{shotName}</span>
            </div>
          )}

          <div className="court-actions">
            <input
              ref={inputRef}
              type="file"
              accept=".pdf,image/*"
              multiple
              onChange={(event) => {
                ingest(Array.from(event.target.files ?? []));
                event.target.value = "";
              }}
            />
            <button className="browse-button" type="button" onClick={() => inputRef.current?.click()}>
              <UploadIcon />
              Browse Files
            </button>
            <button className="demo-button" type="button" onClick={takeDemoShot} disabled={isScoring}>
              Take a shot
            </button>
            <span>or drag a file</span>
          </div>
        </section>

        <section className="rack" aria-labelledby="rack-title">
          <div className="rack-heading">
            <div>
              <p className="eyebrow">SESSION RACK</p>
              <h2 id="rack-title">Ingested Files <span>{String(files.length).padStart(2, "0")}</span></h2>
            </div>
            <p>Ready for your next PDFX workflow</p>
          </div>

          {files.length ? (
            <div className="file-list">
              {files.map((file, index) => (
                <article className="file-row" key={file.id}>
                  <span className="file-index">{String(index + 1).padStart(2, "0")}</span>
                  <FileGlyph kind={file.kind} />
                  <div className="file-info">
                    <strong>{file.name}</strong>
                    <span>{file.kind === "IMG" ? "Image" : file.kind === "PDF" ? "PDF document" : "File"} · Ready</span>
                  </div>
                  <span className="file-size">{formatSize(file.size)}</span>
                  <button
                    className="remove-button"
                    type="button"
                    aria-label={`Remove ${file.name}`}
                    onClick={() => setFiles((current) => current.filter((item) => item.id !== file.id))}
                  >
                    <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m5 5 10 10M15 5 5 15" /></svg>
                  </button>
                </article>
              ))}
            </div>
          ) : (
            <div className="empty-rack">
              <span>00</span>
              <p>Your scored files will line up here.</p>
            </div>
          )}
        </section>
      </section>

      <footer>
        <span>Files never leave your device.</span>
        <span>NO UPLOADS · NO TRACKING · NO AI</span>
      </footer>
    </main>
  );
}
