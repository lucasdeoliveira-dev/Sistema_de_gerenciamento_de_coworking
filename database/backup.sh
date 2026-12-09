#!/bin/sh
set -eu

export PGHOST="${PGHOST:-db}"
export PGPORT="${PGPORT:-5432}"
export PGDATABASE="${DB_NAME:?Defina DB_NAME}"
export PGUSER=sgec_owner
export PGPASSWORD="${DB_OWNER_PASSWORD:?Defina DB_OWNER_PASSWORD}"
export PGOPTIONS="-c client_min_messages=warning"

HORA=02
DISCO="${BACKUP_DISCO:-/host/c}"
PRINCIPAL="$DISCO/backup"
TRABALHO="${BACKUP_TRABALHO:-/tmp/sgec-backup}"
MANTER="${BACKUP_MANTER:-5}"
case "$MANTER" in ""|*[!0-9]*|0) MANTER=5 ;; esac
INTERVALO="${BACKUP_INTERVALO_SEGUNDOS:-2}"
SENHA="${BACKUP_SENHA:-}"
CRIPTOGRAFIA="ZIP AES-256"
SETEZIP=$(command -v 7zz || command -v 7z || command -v 7za || true)
PADRAO='^sgec-[0-9]{8}-[0-9]{6}\.zip$'

sql() { psql -X -q -t -A -v ON_ERROR_STOP=1 "$@"; }

caminho_no_container() {
    printf '%s' "$1" | sed -e 's#^[Cc]:##' -e 's#\\#/#g' -e "s#^#$DISCO#"
}

garantir_principal() {
    if mkdir -p "$PRINCIPAL" 2>/dev/null; then return 0; fi
    printf '%s\n' '[backup] não foi possível criar C:\backup' >&2
    return 1
}

mkdir -p "$TRABALHO"
chmod 700 "$TRABALHO"
garantir_principal || true

echo "[backup] aguardando o banco..."
until sql -c 'SELECT 1 FROM backup_configuracao LIMIT 1' >/dev/null 2>&1; do sleep 3; done

sql >/dev/null <<'SQL'
UPDATE backups SET status = 'FALHOU', erro = 'Interrompido (o serviço de backup reiniciou).', concluido_em = clock_timestamp()
 WHERE status = 'EM_ANDAMENTO';
UPDATE backup_configuracao SET verificacao = 'VERIFICANDO' WHERE pasta_adicional IS NOT NULL;
SQL

registrar_verificacao() {
    sql -v pasta="$1" -v status="$2" -v mensagem="$3" >/dev/null <<'SQL'
UPDATE backup_configuracao
   SET verificacao = :'status', verificacao_mensagem = :'mensagem', verificado_em = clock_timestamp()
 WHERE pasta_adicional = :'pasta';
SQL
}

conferir_pasta() {
    pasta="$1"
    destino=$(caminho_no_container "$pasta")
    if [ ! -d "$destino" ]; then
        registrar_verificacao "$pasta" NAO_EXISTE "A pasta $pasta não existe. Crie a pasta no servidor ou corrija o caminho."
        return 1
    fi
    if ! (: > "$destino/.sgec-teste") 2>/dev/null; then
        registrar_verificacao "$pasta" SEM_PERMISSAO "O serviço de backup não tem permissão para gravar em $pasta."
        return 1
    fi
    rm -f "$destino/.sgec-teste"
    registrar_verificacao "$pasta" OK "Todo backup também será copiado para $pasta."
    return 0
}

verificar_pendente() {
    pasta=$(sql -c "SELECT pasta_adicional FROM backup_configuracao WHERE verificacao = 'VERIFICANDO'")
    [ -n "$pasta" ] && conferir_pasta "$pasta" || true
}

apagar_antigos() {
    ls -1 "$1" 2>/dev/null | grep -E "$PADRAO" | sort -r | tail -n "+$((MANTER + 1))" | while read -r antigo; do
        rm -f "$1/$antigo"
        echo "[backup] removido o mais antigo de $1 (limite de $MANTER cópias): $antigo"
    done
}

atualizar_disponiveis() {
    lista=$(ls -1 "$PRINCIPAL" 2>/dev/null | grep -E "$PADRAO" | tr '\n' ',' || true)
    sql -v lista="$lista" >/dev/null <<'SQL'
UPDATE backups
   SET disponivel = (arquivo = ANY (string_to_array(:'lista', ',')))
 WHERE arquivo IS NOT NULL;
SQL
}

falhar() {
    sql -v id="$1" -v erro="$2" >/dev/null <<'SQL'
UPDATE backups SET status = 'FALHOU', erro = left(:'erro', 500), concluido_em = clock_timestamp() WHERE id = :'id';
SQL
    printf '[backup] #%s FALHOU: %s\n' "$1" "$2" >&2
}

copiar_para_adicional() {
    nome="$1"
    copia_pasta=$(sql -c "SELECT coalesce(pasta_adicional, '') FROM backup_configuracao")
    copia_status=SEM_PASTA
    copia_erro=""
    [ -z "$copia_pasta" ] && return 0
    if ! conferir_pasta "$copia_pasta"; then
        copia_status=FALHOU
        copia_erro=$(sql -c "SELECT verificacao_mensagem FROM backup_configuracao")
        return 0
    fi
    destino=$(caminho_no_container "$copia_pasta")
    if cp "$PRINCIPAL/$nome" "$destino/.$nome.parcial" 2>/dev/null && mv "$destino/.$nome.parcial" "$destino/$nome"; then
        copia_status=OK
        apagar_antigos "$destino"
    else
        rm -f "$destino/.$nome.parcial"
        copia_status=FALHOU
        copia_erro="Não foi possível copiar o arquivo para $copia_pasta."
    fi
}

executar() {
    id="$1"
    if ! garantir_principal; then falhar "$id" "Não foi possível criar a pasta C:\\backup no servidor."; return; fi
    if [ -z "$SETEZIP" ]; then falhar "$id" "O 7-Zip não está instalado no serviço de backup."; return; fi
    if [ "${#SENHA}" -lt 12 ]; then falhar "$id" "Defina BACKUP_SENHA no .env com pelo menos 12 caracteres."; return; fi

    base="sgec-$(date +%Y%m%d-%H%M%S)"
    nome="$base.zip"
    dump="$TRABALHO/$base.dump"
    pacote="$TRABALHO/$nome"
    erro="$TRABALHO/erro.txt"
    rm -f "$TRABALHO"/*
    echo "[backup] #$id gerando $nome"

    if pg_dump -Fc --no-owner -f "$dump" 2>"$erro" \
        && pg_restore -l "$dump" >/dev/null 2>>"$erro" \
        && "$SETEZIP" a -tzip -mem=AES256 -mx=5 -p"$SENHA" -bso0 -bsp0 "$pacote" "$dump" 2>>"$erro" \
        && "$SETEZIP" t -p"$SENHA" -bso0 -bsp0 "$pacote" 2>>"$erro" \
        && cp "$pacote" "$PRINCIPAL/.$nome.parcial" 2>>"$erro" \
        && mv "$PRINCIPAL/.$nome.parcial" "$PRINCIPAL/$nome" 2>>"$erro"; then
        rm -f "$dump" "$pacote"
        tamanho=$(wc -c < "$PRINCIPAL/$nome" | tr -d ' ')
        copiar_para_adicional "$nome"
        sql -v id="$id" -v arquivo="$nome" -v tamanho="$tamanho" -v cripto="$CRIPTOGRAFIA" \
            -v copia_pasta="$copia_pasta" -v copia_status="$copia_status" -v copia_erro="$copia_erro" >/dev/null <<'SQL'
UPDATE backups
   SET status = 'CONCLUIDO', arquivo = :'arquivo', tamanho_bytes = :'tamanho', disponivel = true,
       criptografia = :'cripto', copia_pasta = NULLIF(:'copia_pasta', ''), copia_status = :'copia_status',
       copia_erro = NULLIF(:'copia_erro', ''), concluido_em = clock_timestamp()
 WHERE id = :'id';
SQL
        echo "[backup] #$id concluído ($tamanho bytes, cópia adicional: $copia_status)"
        apagar_antigos "$PRINCIPAL"
        atualizar_disponiveis
    else
        rm -f "$dump" "$pacote" "$PRINCIPAL/.$nome.parcial"
        falhar "$id" "$(head -c 500 "$erro")"
    fi
    rm -f "$erro"
}

atualizar_disponiveis
printf '[backup] pronto: backup automático todo dia às %s:00, criptografado (%s), guardando as últimas %s cópias em C:\\backup\n' "$HORA" "$CRIPTOGRAFIA" "$MANTER"
[ -z "$SETEZIP" ] && echo "[backup] ATENÇÃO: 7-Zip não encontrado" >&2
[ "${#SENHA}" -lt 12 ] && echo "[backup] ATENÇÃO: BACKUP_SENHA ausente ou com menos de 12 caracteres" >&2

while true; do
    verificar_pendente

    if [ "$(date +%H)" = "$HORA" ]; then
        agendado=$(sql <<'SQL' || true
INSERT INTO backups (origem, status, iniciado_em)
SELECT 'AGENDADO', 'EM_ANDAMENTO', clock_timestamp()
 WHERE NOT EXISTS (SELECT 1 FROM backups WHERE origem = 'AGENDADO' AND solicitado_em::date = current_date)
   AND NOT EXISTS (SELECT 1 FROM backups WHERE status IN ('SOLICITADO', 'EM_ANDAMENTO'))
RETURNING id;
SQL
)
        [ -n "$agendado" ] && executar "$agendado"
    fi

    pedido=$(sql <<'SQL'
UPDATE backups SET status = 'EM_ANDAMENTO', iniciado_em = clock_timestamp()
 WHERE id = (SELECT id FROM backups WHERE status = 'SOLICITADO' ORDER BY solicitado_em LIMIT 1 FOR UPDATE SKIP LOCKED)
RETURNING id;
SQL
)
    [ -n "$pedido" ] && executar "$pedido"
    sleep "$INTERVALO"
done
