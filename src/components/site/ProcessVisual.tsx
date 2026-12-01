import type { ProcessVisualKind } from "@/content/process";
import { cn } from "@/lib/utils";
import type { CSSProperties, ReactNode } from "react";

/**
 * Visual tiap langkah "How I build": potongan ASLI dari repo backend
 * (go-portfolio-backend) — nama berkas migrasi, SQL, envelope dari
 * docs/API-CONTRACT.md, anotasi Swagger, dua baris penjaga di router, nama
 * test, dan urutan workflow image. Tidak ada keluaran terminal, angka waktu,
 * atau hasil yang dikarang: hanya teks yang memang ada di berkas sumbernya.
 *
 * Murni presentasi (tanpa hook), jadi bisa dirender di server maupun klien.
 * Hiasan: teks yang sama sudah dijelaskan di paragraf langkahnya, jadi
 * pemanggil menyembunyikannya dari pembaca layar.
 */
export function ProcessVisual({
  kind,
  className,
}: {
  kind: ProcessVisualKind;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "bg-ink-2/90 text-cream border-cream/10 flex flex-col overflow-hidden rounded-[1.5rem] border font-mono text-[12px] leading-[1.7] shadow-[0_40px_80px_-40px_rgba(255,90,31,0.35)]",
        className,
      )}
    >
      {kind === "schema" ? (
        <Schema />
      ) : kind === "contract" ? (
        <Contract />
      ) : kind === "guard" ? (
        <Guard />
      ) : (
        <Ship />
      )}
    </div>
  );
}

/** Bilah judul jendela: nama berkas. */
function Tab({ children }: { children: ReactNode }) {
  return (
    <div className="text-dust flex items-center gap-2 border-b border-white/[0.08] px-5 py-3 text-[11px]">
      <span className="bg-ember size-1.5 shrink-0 rounded-full" />
      <span className="truncate">{children}</span>
    </div>
  );
}

const C = ({ children }: { children: ReactNode }) => (
  <span className="text-dust">{children}</span>
);
const K = ({ children }: { children: ReactNode }) => (
  <span className="text-ember-hot">{children}</span>
);
const S = ({ children }: { children: ReactNode }) => (
  <span className="text-peach">{children}</span>
);

/**
 * Kecepatan parallax isi panel (`--k`, lihat `.px-inner` di globals.css):
 * panel bersebelahan bergerak sedikit berbeda, jadi kartu terasa berlapis.
 */
const depth = (k: number) => ({ "--k": k }) as CSSProperties;

/** Blok kode. `wrap`: baris panjang dibungkus tampilan (isi tetap satu baris). */
function Code({
  children,
  wrap,
  k = 0,
}: {
  children: ReactNode;
  wrap?: boolean;
  k?: number;
}) {
  return (
    <pre
      style={depth(k)}
      className={cn(
        "px px-inner overflow-hidden px-5 py-4 font-[inherit]",
        wrap ? "break-all whitespace-pre-wrap" : "whitespace-pre",
      )}
    >
      {children}
    </pre>
  );
}

const MIGRATIONS = [
  "20251119024357_init_schema.sql",
  "20251201030300_add_users.sql",
  "20251209085143_update_contact_messages_schema.sql",
  "20251211044428_upgrade_projects_case_study.sql",
  "20260711015108_add_revoked_tokens.sql",
  "20260905103500_add_password_reset_tokens.sql",
];

function Schema() {
  return (
    <div className="grid min-h-0 grid-cols-1 sm:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
      <div className="min-w-0 border-white/[0.08] max-sm:border-b sm:border-r">
        <Tab>migrations/</Tab>
        <ol className="px px-inner px-5 py-4" style={depth(1)}>
          {MIGRATIONS.map((name, i) => (
            <li key={name} className="flex gap-3 truncate">
              <span className="text-dust tabular-nums">{i + 1}</span>
              <span className={cn("truncate", i === 0 && "text-cream")}>
                {name}
              </span>
            </li>
          ))}
          <li className="text-ember-hot mt-1 flex gap-3">
            <span className="text-dust">#</span>atlas.sum
          </li>
        </ol>
      </div>
      <div className="min-w-0">
        <Tab>20251119024357_init_schema.sql</Tab>
        <Code k={-1}>
          <K>CREATE TABLE</K>
          {" tags (\n  id         uuid "}
          <K>PRIMARY KEY</K> <K>DEFAULT</K>
          {" uuid_generate_v4(),\n  name       varchar(100) "}
          <K>NOT NULL</K>
          {",\n  type       varchar(50),\n  created_at timestamptz "}
          <K>NOT NULL DEFAULT</K>
          {" now(),\n  updated_at timestamptz "}
          <K>NOT NULL DEFAULT</K>
          {" now()\n);"}
        </Code>
      </div>
    </div>
  );
}

function Contract() {
  return (
    <div className="grid min-h-0 grid-cols-1 sm:grid-cols-2">
      <div className="min-w-0 border-white/[0.08] max-sm:border-b sm:border-r">
        <Tab>200 · docs/API-CONTRACT.md</Tab>
        <Code k={1}>
          {"{\n  "}
          <K>&quot;data&quot;</K>
          {": [ … ],\n  "}
          <K>&quot;meta&quot;</K>
          {": {\n    "}
          <K>&quot;page&quot;</K>
          {": "}
          <S>1</S>
          {",\n    "}
          <K>&quot;limit&quot;</K>
          {": "}
          <S>12</S>
          {",\n    "}
          <K>&quot;total&quot;</K>
          {": "}
          <S>42</S>
          {",\n    "}
          <K>&quot;hasMore&quot;</K>
          {": "}
          <S>true</S>
          {"\n  }\n}"}
        </Code>
      </div>
      <div className="min-w-0">
        <Tab>4xx · 5xx · error envelope</Tab>
        <Code k={-0.6}>
          {"{\n  "}
          <K>&quot;error&quot;</K>
          {": {\n    "}
          <K>&quot;message&quot;</K>
          {": "}
          <S>&quot;…&quot;</S>
          {",\n    "}
          <K>&quot;code&quot;</K>
          {": "}
          <S>&quot;NOT_FOUND&quot;</S>
          {",\n    "}
          <K>&quot;details&quot;</K>
          {": "}
          <S>null</S>
          {"\n  },\n  "}
          <K>&quot;requestId&quot;</K>
          {": "}
          <S>&quot;…&quot;</S>
          {"\n}"}
        </Code>
      </div>
      <div className="min-w-0 border-t border-white/[0.08] sm:col-span-2">
        <Code k={0.5}>
          <C>{"// @Summary      Get public projects"}</C>
          {"\n"}
          <C>{"// @Success      200  {object}  ProjectsListResponse"}</C>
          {"\n"}
          <C>{"// @Router       /projects [get]"}</C>
        </Code>
      </div>
    </div>
  );
}

function Guard() {
  return (
    <div className="flex min-h-0 flex-col [&>*]:shrink-0">
      <Tab>internal/http/router.go</Tab>
      <Code k={1}>
        admin := api.Group(<S>&quot;/admin&quot;</S>){"\n"}admin.Use(middleware.
        <K>AuthJWT</K>(deps.Config, deps.Denylist))
        {"\n"}admin.Use(middleware.<K>RequireRole</K>(<S>&quot;admin&quot;</S>))
      </Code>
      <div className="border-t border-white/[0.08]">
        <Tab>internal/repository/project_repository.go</Tab>
        <Code k={-0.5}>
          q = q.Where(<S>`EXISTS ( … </S>
          <S>LOWER(t.name) = ?</S>
          <S>)`</S>, strings.ToLower(params.Tag))
        </Code>
      </div>
      <div className="border-t border-white/[0.08]">
        <Tab>tests · go test -race ./...</Tab>
        <Code k={0.8}>
          <K>func</K> TestSemuaRouteBerpenjaga(t *testing.T)
          {"\n"}
          <K>func</K> TestAdminRouteRejectsNonAdmin(t *testing.T)
        </Code>
      </div>
    </div>
  );
}

const PIPELINE = [
  { what: "push to master", where: ".github/workflows/image.yml" },
  { what: "build image", where: "docker/build-push-action" },
  { what: "scan every layer", where: "tools/periksa-image.sh" },
  {
    what: "push",
    where: "ghcr.io/${GITHUB_REPOSITORY,,}:${GITHUB_SHA}",
  },
  { what: "update.sh", where: "backup → migrate → wait for healthy" },
];

function Ship() {
  return (
    <div className="grid min-h-0 grid-cols-1 sm:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
      <div className="min-w-0 border-white/[0.08] max-sm:border-b sm:border-r">
        <Tab>image.yml → update.sh</Tab>
        <ol className="px px-inner relative px-5 py-4" style={depth(1)}>
          <span
            aria-hidden="true"
            className="bg-cream/15 absolute top-6 bottom-6 left-[1.6rem] w-px"
          />
          {PIPELINE.map((row) => (
            <li key={row.what} className="relative flex gap-4 py-1">
              <span className="bg-ember ring-ink-2 relative mt-[0.45em] size-2.5 shrink-0 rounded-full ring-4" />
              <span className="min-w-0">
                <span className="text-cream block">{row.what}</span>
                <span className="text-dust block truncate">{row.where}</span>
              </span>
            </li>
          ))}
        </ol>
      </div>
      <div className="min-w-0">
        <Tab>deploy/Dockerfile</Tab>
        <Code wrap k={-1}>
          <K>ARG</K> RUNTIME_IMAGE=gcr.io/distroless/static-debian12:nonroot
          {"\n"}
          <K>FROM</K> ${"{RUNTIME_IMAGE}"}
          {"\n"}
          <K>HEALTHCHECK</K> … CMD [<S>&quot;/app/healthcheck&quot;</S>]
        </Code>
      </div>
    </div>
  );
}
