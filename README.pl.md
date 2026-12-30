# SELLIS od saleis.live

SELLIS to mały przyjaciel w 3D na Twoją stronę, do aplikacji i dla Twojego agenta AI. Weź go, zmień, co robi, i podłącz własne AI.

| Folder | Co w nim jest |
|---|---|
| `dist/`, `src/` | Postać i wszystko, co robi: oprowadzanie, reakcje, czat, głos. |
| `buddy/` | Małe okienko, w którym SELLIS podskakuje, gdy agent skończy pracę albo Cię potrzebuje. |
| `AGENTS.md` | Instrukcja dla Twojego agenta piszącego kod. |

**Powiedz agentowi:** „Przeczytaj AGENTS.md w tym folderze, dodaj SELLISA do mojej aplikacji i niech oprowadza ludzi”.

[![Zainstaluj 2027, minutowa noworoczna gra z SELLISEM](game/2027/preview.jpg)](https://developers.saleis.live/2027)

**Gra „Zainstaluj 2027”:** minutowa noworoczna gra z SELLISEM, po polsku i po angielsku. [Zagraj](https://developers.saleis.live/2027) albo zajrzyj do `game/2027`. U siebie: `python3 -m http.server 8000`, potem http://localhost:8000/game/2027/

Kumpel: `node buddy/buddy.mjs`, potem http://127.0.0.1:8788/?lang=pl
Licencje: kod Apache 2.0 (`LICENSE`), postać SELLISA osobno (`LICENSE-ART.md`). Pełny opis po angielsku: `README.md`.


- **Jedna notatka do saleis.live: adres Twojej strony** (nazwa domeny) i dwie litery języka, żebyśmy wiedzieli, gdzie SELLIS działa. Wysyła ją przeglądarka odwiedzającego przy wyświetleniu strony, więc nasz serwer dostaje to zapytanie jak każde inne. Zapisujemy tylko adres Twojej strony i dni, w które się odezwała, nic o odwiedzających; kasujemy po 12 miesiącach ciszy. Nic nie jest zapisywane w przeglądarce. Nie wysyła się z adresów testowych ani wtedy, gdy przeglądarka prosi, żeby jej nie śledzić. Wyłącznik: `data-report="off"` (`report: false`). Jeśli Twoje przepisy tego wymagają, wpisz to do swojej polityki prywatności.
- Na samym końcu Twojej strony dodaje się malutki napis „SELLIS by saleis.live”, z dala od postaci. Jest częścią strony i niczego nie zasłania. Zostaw go: wymaga tego licencja.

Chcesz go sprzedawać albo zbudować na nim własny produkt? [Napisz do nas](https://developers.saleis.live/?lang=pl#contact).
