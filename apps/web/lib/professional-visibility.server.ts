import "server-only";
// Satu-satunya syarat "boleh tampil ke publik". WAJIB dipakai setiap query publik ke member_professionals:
// yang tidak membuka jasa hanya data internal (docs/arsitektur-profesional.md § 14.7).
import { and, eq, isNull, or } from "drizzle-orm";
import { memberProfessionals } from "@jalajogja/db";

export const publicProfessional = () => and(
  eq(memberProfessionals.isActive, true),
  or(isNull(memberProfessionals.offersService), eq(memberProfessionals.offersService, true)),
)!;
