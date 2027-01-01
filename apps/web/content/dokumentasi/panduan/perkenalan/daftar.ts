import type { Kelompok } from "../../tipe";
import { apaItuJalakarta } from "./apa-itu-jalakarta";
import { artiIstilah } from "./arti-istilah";
import { siapaYangMemakaiJalakarta } from "./siapa-yang-memakai-jalakarta";
import { websiteDanDashboard } from "./website-dan-dashboard";
import { yangBisaDilakukan } from "./yang-bisa-dilakukan";

export const perkenalan: Kelompok[] = [
  {
    id: "perkenalan", judul: "Perkenalan",
    panduan: [
      apaItuJalakarta,
      siapaYangMemakaiJalakarta,
      websiteDanDashboard,
      yangBisaDilakukan,
      artiIstilah,
    ],
  },
];
