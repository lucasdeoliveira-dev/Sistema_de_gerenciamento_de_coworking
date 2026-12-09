-- Impede espaços com o mesmo nome mudando só maiúsculas ou espaços nas pontas
-- (ex.: "Sala Reunião 1" e "SALA REUNIÃO 1"). Antes de aplicar, renomeie
-- duplicados que já existam, senão a criação do índice falha.
CREATE UNIQUE INDEX uq_espacos_nome_normalizado ON espacos (lower(btrim(nome)));
