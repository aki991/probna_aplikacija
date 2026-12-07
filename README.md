# Radionica – probna aplikacija

Probna Android aplikacija za proveru: glasovne pretrage (srpski), kamere sa smanjivanjem slike,
poziva / SMS-a / Vibera i izvoza-uvoza podataka. Svi podaci ostaju na telefonu.

APK se pravi automatski na svaki push (GitHub Actions) i pojavljuje se u **Releases**.

Lokalno: `npm ci && npm run build && npx cap sync android`, pa otvori `android/` u Android Studiju.

Napomena: `android/app/probna.keystore` je ključ samo za probne verzije (da se nove verzije instaliraju preko starih).
Za pravu aplikaciju napraviti novi ključ i ne držati ga u repozitorijumu.
