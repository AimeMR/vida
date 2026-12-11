-- Vistes v_* per a les preguntes estrella (docs/07). Les crea `make ingest` després de les taules.

-- Evolució de la població de Catalunya
CREATE OR REPLACE VIEW v_poblacio_any AS
SELECT periode,
       SUM(poblacio) AS poblacio,
       SUM(homes) AS homes,
       SUM(dones) AS dones
FROM poblacio_municipis
GROUP BY periode;

-- Atur per comarques 2023 vs 2024: mitjana de les taxes municipals ponderada per població
CREATE OR REPLACE VIEW v_atur_comarques AS
SELECT codi_comarca,
       comarca,
       ROUND(SUM(taxa_atur * poblacio) FILTER (WHERE periode = 2023)
             / SUM(poblacio) FILTER (WHERE periode = 2023 AND taxa_atur IS NOT NULL), 2) AS taxa_atur_2023,
       ROUND(SUM(taxa_atur * poblacio) FILTER (WHERE periode = 2024)
             / SUM(poblacio) FILTER (WHERE periode = 2024 AND taxa_atur IS NOT NULL), 2) AS taxa_atur_2024,
       ROUND(taxa_atur_2024 - taxa_atur_2023, 2) AS variacio_punts
FROM atur_municipis
GROUP BY codi_comarca, comarca;

-- Piràmide d'edats per grups de 5 anys
CREATE OR REPLACE VIEW v_piramide_edats AS
SELECT periode, codi_municipi, municipi, codi_comarca, comarca,
       grup_edat, edat_inici_grup, sexe,
       SUM(poblacio) AS poblacio
FROM piramide_edats
GROUP BY ALL;
