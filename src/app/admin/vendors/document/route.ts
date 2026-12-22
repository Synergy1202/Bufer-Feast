import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/server/auth";
import { adminClient } from "@/lib/server/admin";
import { isDemoMode } from "@/lib/demo/mode";
import { recordAdminAudit } from "@/lib/server/audit";

type DocumentType = "identity" | "cac";

export async function GET(request: Request) {
  const url = new URL(request.url);

  const userId = url.searchParams.get("user_id");
  const documentType = url.searchParams.get(
    "type",
  ) as DocumentType | null;

  if (!userId) {
    return NextResponse.json(
      {
        error: "Missing vendor user ID.",
      },
      {
        status: 400,
      },
    );
  }

  if (
    documentType !== "identity" &&
    documentType !== "cac"
  ) {
    return NextResponse.json(
      {
        error: "Invalid document type.",
      },
      {
        status: 400,
      },
    );
  }

  try {
    const adminUser = await requireAdmin();

    // Every document view is logged before the file is served. If the log
    // can't be saved, the document isn't shown.
    await recordAdminAudit({
      adminUserId: adminUser.id,
      action: "vendor_document_viewed",
      targetUserId: userId,
      targetApplicationUserId: userId,
      notes: documentType === "identity" ? "ID document" : "CAC certificate",
      metadata: { type: documentType },
    });

    if (isDemoMode()) {
      return new NextResponse(
        "Demo mode: sample applications have no stored documents. With Supabase connected, this opens the uploaded file.",
        { headers: { "content-type": "text/plain; charset=utf-8" } },
      );
    }

    const admin = adminClient();

    const { data: application, error: applicationError } =
      await admin
        .from("fernami_vendor_applications")
        .select(
          "user_id, id_document_url, cac_document_url",
        )
        .eq("user_id", userId)
        .maybeSingle();

    if (applicationError) {
      console.error(
        "Application lookup error:",
        applicationError.message,
      );

      return NextResponse.json(
        {
          error: "Could not load vendor application.",
        },
        {
          status: 500,
        },
      );
    }

    if (!application) {
      return NextResponse.json(
        {
          error: "Vendor application not found.",
        },
        {
          status: 404,
        },
      );
    }

    const storagePath =
      documentType === "identity"
        ? application.id_document_url
        : application.cac_document_url;

    if (!storagePath) {
      return NextResponse.json(
        {
          error: "This document has not been uploaded.",
        },
        {
          status: 404,
        },
      );
    }

    const { data: signedUrlData, error: signedUrlError } =
      await admin.storage
        .from("vendor-documents")
        .createSignedUrl(storagePath, 300);

    if (signedUrlError || !signedUrlData?.signedUrl) {
      console.error(
        "Signed URL error:",
        signedUrlError?.message,
      );

      return NextResponse.json(
        {
          error: "Could not create a secure document link.",
        },
        {
          status: 500,
        },
      );
    }

    return NextResponse.redirect(signedUrlData.signedUrl);
  } catch (error) {
    console.error("Admin document access error:", error);

    return NextResponse.json(
      {
        error: "You are not authorized to view this document.",
      },
      {
        status: 403,
      },
    );
  }
}