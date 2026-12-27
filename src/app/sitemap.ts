import type { MetadataRoute } from "next";
import { and, eq } from "drizzle-orm";

import { getDb } from "@/db";
import { monitors } from "@/db/schema";
import { getSiteUrl } from "@/lib/site";

export const revalidate = 300;

async function loadPublicSlugs(): Promise<{ slug: string; updatedAt: Date }[]> {
  try {
    return await getDb()
      .select({ slug: monitors.slug, updatedAt: monitors.updatedAt })
      .from(monitors)
      .where(and(eq(monitors.isPublic, true), eq(monitors.isActive, true)));
  } catch (error) {
    // Sitemap не должен падать из-за недоступной БД: без неё останутся статические разделы.
    console.error("sitemap: failed to load public monitors", error);
    return [];
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = getSiteUrl();
  const now = new Date();
  const publicMonitors = await loadPublicSlugs();

  const staticEntries: MetadataRoute.Sitemap = [
    { url: `${base}/`, lastModified: now, changeFrequency: "daily", priority: 1 },
    { url: `${base}/status`, lastModified: now, changeFrequency: "hourly", priority: 0.8 },
  ];

  const monitorEntries: MetadataRoute.Sitemap = publicMonitors.map((monitor) => ({
    url: `${base}/status/${monitor.slug}`,
    lastModified: monitor.updatedAt ?? now,
    changeFrequency: "hourly",
    priority: 0.6,
  }));

  return [...staticEntries, ...monitorEntries];
}
