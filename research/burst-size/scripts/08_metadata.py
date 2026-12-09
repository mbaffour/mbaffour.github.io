"""Paper-level and value-level metadata for the compiled burst sizes.

Everything here is pattern-based reading of the paper text, so every field records where it
came from, and accuracy was checked by hand on a random sample (see README).

Paper level (from the full-text XML):
  host_species (most frequent bacterial binomial in title+abstract, abbreviations resolved),
  phage_family / morphotype (family names and myo/sipho/podovirus words, most frequent),
  genome_kb, gc_percent, accessions, lifestyle (lytic/temperate wording), isolation source,
  environment (for natural-community studies), country of the first affiliation, keywords,
  licence, and the one-step method: MOI, temperature, medium.
Value level (from the sentence or table row the value came from):
  phage_name, latent_period_min, eclipse_period_min, and condition words (mutant, temperature,
  antibiotic, resistant host, medium) that mark a value as measured under a special condition.

Usage: python 08_metadata.py WORK   (reads WORK/xml/, WORK/papers.json)
Writes WORK/paper_meta.json
"""
import json, re, sys, pathlib, collections, concurrent.futures as cf
import xml.etree.ElementTree as ET

GENERA = """Acinetobacter Aeromonas Agrobacterium Alteromonas Bacillus Bacteroides Bdellovibrio Bifidobacterium Bordetella
Brucella Burkholderia Campylobacter Caulobacter Citrobacter Clostridioides Clostridium Corynebacterium Cronobacter
Cutibacterium Propionibacterium Dickeya Edwardsiella Enterobacter Enterococcus Erwinia Escherichia Flavobacterium
Gordonia Haemophilus Hafnia Helicobacter Klebsiella Lactobacillus Lactiplantibacillus Lacticaseibacillus Limosilactobacillus
Lactococcus Legionella Leuconostoc Listeria Microbacterium Moraxella Morganella Mycobacterium Mycolicibacterium Neisseria
Paenibacillus Pantoea Pasteurella Pectobacterium Photobacterium Prochlorococcus Proteus Providencia Pseudoalteromonas
Pseudomonas Ralstonia Rhizobium Rhodobacter Rhodococcus Ruegeria Salmonella Serratia Shewanella Shigella Sinorhizobium
Staphylococcus Stenotrophomonas Streptococcus Streptomyces Synechococcus Synechocystis Anabaena Nostoc Microcystis Tenacibaculum
Vibrio Xanthomonas Xylella Yersinia Achromobacter Aliivibrio Arthrobacter Azotobacter Cellulophaga Chryseobacterium Cupriavidus
Delftia Elizabethkingia Enterobacteriaceae Fusobacterium Geobacillus Gluconobacter Kosakonia Leclercia Lelliottia Mannheimia
Methylobacterium Myxococcus Nocardia Oenococcus Pediococcus Phaeobacter Pluralibacter Porphyromonas Raoultella Riemerella
Roseobacter Sphingomonas Streptomyces Sulfitobacter Thermus Tetragenococcus Weissella Yokenella Ochrobactrum Brevibacillus
Pelagibacter Polaribacter Psychrobacter Marinomonas Halomonas Glaciecola Colwellia Shinella Paracoccus Gardnerella
Cutibacterium Faecalibacterium Akkermansia Prevotella Parabacteroides Ruminococcus Veillonella Kluyvera Proteus Leptospira
Xenorhabdus Photorhabdus Plesiomonas Edwardsiella Francisella Coxiella Chlamydia Treponema Borrelia Mycoplasma""".split()
GENERA = sorted(set(GENERA))
BINOMIAL = re.compile(r"\b(" + "|".join(GENERA) + r")\s+([a-z][a-z\-]{2,})\b")
ABBR = re.compile(r"\b([A-Z])\.\s?([a-z][a-z\-]{2,})\b")
NOT_EPITHET = {"spp", "species", "strain", "strains", "phage", "phages", "bacteriophage", "bacteriophages", "and", "isolates",
               "isolate", "infection", "infections", "host", "hosts", "cells", "cell", "sequence", "genome", "genus", "were", "was",
               "is", "are", "in", "of", "with", "from", "biofilm", "biofilms", "clinical", "lysis", "virus", "viruses", "the", "that"}

FAMILIES = """Myoviridae Siphoviridae Podoviridae Ackermannviridae Autographiviridae Chaseviridae Demerecviridae Drexlerviridae
Herelleviridae Straboviridae Schitoviridae Zobellviridae Peduoviridae Mesyanzhinovviridae Casjensviridae Kyanoviridae Guelinviridae
Rountreeviridae Salasmaviridae Vertoviridae Orlajensenviridae Aliceevansviridae Stanwilliams