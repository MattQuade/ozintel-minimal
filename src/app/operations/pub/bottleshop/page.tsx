"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import OpsGate from "@/components/OpsGate";
import ReceiptCropEditor from "@/components/ReceiptCropEditor";
import {
  enableBottleShopPush,
  syncAppBadge,
} from "@/lib/client/bottleShopPush";
import {
  exportCroppedJpegFromBlob,
  exportCroppedJpegFromSrc,
  FULL_CROP,
  type CropRectNorm,
} from "@/lib/client/cropImage";
import { prepareReceiptFileForOcr } from "@/lib/client/compressReceiptImage";
import {
  COFFEE_SIZES,
  tueDrawAmount,
  tueDrawLabel,
  normalizeCoffee3Buttons,
  STOCK_MENU,
  stockMenuChoice,
  stockMenuValue,
  type BottleCategory,
  type CoffeeFormat,
  type CoffeeSize,
} from "@/lib/operations/pub/bottleShopCategories";

type ProductDraft = {
  price: string;
  quantity: string;
  name: string;
  stock: string;
  buttons: [string, string, string];
};

type Product = {
  id: string;
  name: string;
  price: number;
  quantity: number;
  imageUrl: string;
  active: boolean;
  category: BottleCategory;
  coffeeFormat?: CoffeeFormat;
  buttons?: string[];
};

type Order = {
  id: string;
  createdAt: string;
  customerName: string;
  customerNote: string;
  customerId?: string;
  pubReply?: string;
  pubReplyAt?: string;
  lines: Array<{
    productId: string;
    name: string;
    quantity: number;
    unitPrice: number;
    milk?: string;
  }>;
  total: number;
  status: "reserved" | "collected" | "cancelled";
};

function OrderReplyBox({
  order,
  onDone,
}: {
  order: Order;
  onDone: (message: string) => void;
}) {
  const [text, setText] = useState(order.pubReply || "");
  const [sending, setSending] = useState(false);
  const [note, setNote] = useState("");

  const send = async () => {
    const reply = text.trim();
    if (!reply) {
      setNote("Enter a reply");
      onDone("Enter a reply");
      return;
    }
    setSending(true);
    setNote("");
    try {
      const res = await fetch("/api/operations/pub/bottleshop", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "reply", id: order.id, reply }),
      });
      const data = await res.json();
      if (!data.success) {
        const message = data.error || "Could not send the reply";
        setNote(message);
        onDone(message);
        return;
      }
      const message = !order.customerId
        ? "Reply saved, but this reserve has no bottle shop login to deliver it to."
        : data.notified > 0
          ? "Reply sent. They've been notified on their phone."
          : "Reply saved on their bottle shop. They'll see it when they open the link.";
      setNote(message);
      onDone(message);
    } catch {
      setNote("Could not send the reply");
      onDone("Could not send the reply");
    } finally {
      setSending(false);
    }
  };

  return (
    <div style={{ marginTop: 8 }}>
      <input
        type="text"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Reply to this reserve"
        maxLength={240}
        style={{
          width: "100%",
          boxSizing: "border-box",
          marginBottom: 8,
          padding: 10,
          borderRadius: 8,
          border: "1px solid #475569",
          background: "#0f172a",
          color: "white",
        }}
      />
      <button
        type="button"
        onClick={() => void send()}
        disabled={sending}
        style={{
          padding: "8px 12px",
          borderRadius: 8,
          border: "none",
          background: "#b45309",
          color: "white",
          fontWeight: 700,
          cursor: sending ? "default" : "pointer",
        }}
      >
        {sending ? "Sending…" : "Send reply"}
      </button>
      {note ? (
        <p style={{ margin: "8px 0 0", color: "#93c5fd" }}>{note}</p>
      ) : null}
    </div>
  );
}

type ShopCustomer = {
  id: string;
  name: string;
  login?: string;
  phone: string;
  note: string;
  accessCode: string;
  active: boolean;
  createdAt: string;
};

type HubButton = {
  id: string;
  label: string;
};

function money(n: number) {
  return `$${Number(n || 0).toFixed(2)}`;
}

function formatWhen(iso: string) {
  try {
    return new Date(iso).toLocaleString("en-AU", {
      timeZone: "Australia/Sydney",
      weekday: "short",
      day: "numeric",
      month: "short",
      hour: "numeric",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

function pizzaSlots(list: Product[]): Array<Product | null> {
  const slots: Array<Product | null> = list.filter(
    (product) => product.category === "pizza"
  );
  while (slots.length < 2) slots.push(null);
  return slots;
}

const BLANK_PIZZA = { name: "", price: "", quantity: "1" };

function BottleShopAdminInner() {
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [customers, setCustomers] = useState<ShopCustomer[]>([]);
  const [hubButtons, setHubButtons] = useState<HubButton[]>([
    { id: "tue-draw", label: "Tue Nite Draw $3,000" },
    { id: "fri-raffles", label: "Fri Nite Meat Raffles" },
  ]);
  const [drawAmount, setDrawAmount] = useState("3000");
  const [hubDrafts, setHubDrafts] = useState<Record<string, string>>({
    "fri-raffles": "Fri Nite Meat Raffles",
  });
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [reservedCount, setReservedCount] = useState(0);
  const [pushStatus, setPushStatus] = useState("");
  const [newCustomerName, setNewCustomerName] = useState("");
  const [newCustomerLogin, setNewCustomerLogin] = useState("");
  const [newCustomerPhone, setNewCustomerPhone] = useState("");
  const [newCustomerNote, setNewCustomerNote] = useState("");
  const [newProductName, setNewProductName] = useState("");
  const [newProductPrice, setNewProductPrice] = useState("");
  const [newProductQty, setNewProductQty] = useState("1");
  const [newProductCategory, setNewProductCategory] = useState("beer");
  const [newCoffeeSize, setNewCoffeeSize] = useState<CoffeeSize>("small");
  const [newCoffeeButtons, setNewCoffeeButtons] = useState<
    [string, string, string]
  >(["Button 1", "Button 2", "Button 3"]);
  const [blankPizza, setBlankPizza] = useState<
    Record<number, { name: string; price: string; quantity: string }>
  >({});
  const [drafts, setDrafts] = useState<Record<string, ProductDraft>>({});
  const [photoCrop, setPhotoCrop] = useState<{
    productId: string;
    productName: string;
    objectUrl: string;
    file: File;
    fileName: string;
  } | null>(null);
  const [crop, setCrop] = useState<CropRectNorm>(FULL_CROP);
  const cropRef = useRef<CropRectNorm>(FULL_CROP);
  const [cropSaving, setCropSaving] = useState(false);
  const [cropError, setCropError] = useState("");
  const [phoneCamera, setPhoneCamera] = useState(false);
  // Keep the live object URL in a ref so React Strict Mode cleanup cannot
  // revoke the blob the crop UI is still showing.
  const photoObjectUrlRef = useRef<string | null>(null);

  useEffect(() => {
    const ua = navigator.userAgent || "";
    const mobile =
      /iPhone|iPad|iPod|Android/i.test(ua) ||
      window.matchMedia("(pointer: coarse)").matches;
    setPhoneCamera(mobile);
  }, []);

  const onCropChange = useCallback((next: CropRectNorm) => {
    cropRef.current = next;
    setCrop(next);
  }, []);

  const closePhotoCrop = () => {
    if (photoObjectUrlRef.current) {
      URL.revokeObjectURL(photoObjectUrlRef.current);
      photoObjectUrlRef.current = null;
    }
    setPhotoCrop(null);
    cropRef.current = FULL_CROP;
    setCrop(FULL_CROP);
    setCropSaving(false);
    setCropError("");
  };

  useEffect(() => {
    return () => {
      if (photoObjectUrlRef.current) {
        URL.revokeObjectURL(photoObjectUrlRef.current);
        photoObjectUrlRef.current = null;
      }
    };
  }, []);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/operations/pub/bottleshop");
      const data = await res.json();
      if (!data.success) {
        setStatus(data.error || "Failed to load.");
        return;
      }
      const nextProducts: Product[] = data.products || [];
      setProducts(nextProducts);
      setOrders(data.orders || []);
      setCustomers(data.customers || []);
      const nextHub: HubButton[] = Array.isArray(data.hubButtons)
        ? data.hubButtons
        : [];
      if (nextHub.length) {
        setHubButtons(nextHub);
        const nextHubDrafts: Record<string, string> = {};
        for (const b of nextHub) {
          if (b.id === "tue-draw") setDrawAmount(tueDrawAmount(b.label) || "3000");
          else nextHubDrafts[b.id] = b.label;
        }
        setHubDrafts(nextHubDrafts);
      }
      const reserved =
        typeof data.reservedCount === "number"
          ? data.reservedCount
          : (data.orders || []).filter(
              (o: Order) => o.status === "reserved"
            ).length;
      setReservedCount(reserved);
      void syncAppBadge(reserved);
      const nextDrafts: Record<string, ProductDraft> = {};
      for (const p of nextProducts) {
        nextDrafts[p.id] = {
          name: p.name,
          price: String(p.price),
          quantity: String(p.quantity),
          stock: stockMenuValue(p.category || "beer", p.coffeeFormat),
          buttons: normalizeCoffee3Buttons(p.buttons),
        };
      }
      setDrafts(nextDrafts);
      setStatus("");
    } catch (error) {
      console.error(error);
      setStatus("Failed to load bottle shop.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const saveDrawAmount = async () => {
    const label = tueDrawLabel(drawAmount);
    if (!label) {
      setStatus("Type the Tuesday draw amount.");
      return;
    }
    setStatus("Saving the Tuesday draw…");
    try {
      const res = await fetch("/api/operations/pub/bottleshop", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "hubButton", id: "tue-draw", label }),
      });
      const data = await res.json();
      if (!data.success) {
        setStatus(data.error || "Save failed");
        return;
      }
      setHubButtons((prev) =>
        prev.map((b) => (b.id === "tue-draw" ? { ...b, label } : b))
      );
      setStatus(`${label} is on the bottle shop.`);
    } catch (error) {
      console.error(error);
      setStatus("Could not save the Tuesday draw.");
    }
  };

  const saveHubButton = async (id: string) => {
    const label = String(hubDrafts[id] || "").trim();
    if (!label) {
      setStatus("Hub button label cannot be empty");
      return;
    }
    setStatus("Saving hub button…");
    try {
      const res = await fetch("/api/operations/pub/bottleshop", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "hubButton", id, label }),
      });
      const data = await res.json();
      if (!data.success) {
        setStatus(data.error || "Save failed");
        return;
      }
      setHubButtons((prev) =>
        prev.map((b) => (b.id === id ? { ...b, label } : b))
      );
      setStatus("Hub button label saved — public /bottleshop updated.");
    } catch (error) {
      console.error(error);
      setStatus("Hub button save failed.");
    }
  };

  const saveProduct = async (id: string) => {
    const draft = drafts[id];
    if (!draft) return;
    const menu = stockMenuChoice(draft.stock);
    setStatus("Saving…");
    try {
      const res = await fetch("/api/operations/pub/bottleshop", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "product",
          id,
          name: draft.name,
          price: Number(draft.price),
          quantity: Number(draft.quantity),
          category: menu.category,
          coffeeFormat: menu.coffeeFormat,
          ...(menu.coffeeFormat === "3" ? { buttons: draft.buttons } : {}),
        }),
      });
      const data = await res.json();
      if (!data.success) {
        setStatus(data.error || "Save failed");
        return;
      }
      setStatus("Saved.");
      await load();
    } catch (error) {
      console.error(error);
      setStatus("Save failed.");
    }
  };

  const deleteProduct = async (id: string, name: string) => {
    const label = name.trim() || "this product";
    if (!window.confirm(`Delete ${label} from the bottle shop?`)) return;
    setStatus(`Deleting ${label}…`);
    try {
      const res = await fetch("/api/operations/pub/bottleshop", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "deleteProduct", id }),
      });
      const data = await res.json();
      if (!data.success) {
        setStatus(data.error || "Delete failed");
        return;
      }
      await load();
      setStatus(`Deleted ${label}.`);
    } catch (error) {
      console.error(error);
      setStatus("Delete failed.");
    }
  };

  const beginPhotoCrop = (product: Product, file: File | null | undefined) => {
    if (!file) {
      setStatus("No photo selected.");
      return;
    }
    const name = (file.name || "").toLowerCase();
    const looksLikeImage =
      !file.type ||
      file.type.startsWith("image/") ||
      /\.(jpe?g|png|webp|heic|heif)$/.test(name);
    if (!looksLikeImage) {
      setStatus("That file is not an image. Take a photo or pick a JPEG/PNG.");
      return;
    }
    if (photoObjectUrlRef.current) {
      URL.revokeObjectURL(photoObjectUrlRef.current);
      photoObjectUrlRef.current = null;
    }
    const objectUrl = URL.createObjectURL(file);
    photoObjectUrlRef.current = objectUrl;
    cropRef.current = FULL_CROP;
    setCrop(FULL_CROP);
    setCropSaving(false);
    setCropError("");
    setStatus("");
    setPhotoCrop({
      productId: product.id,
      productName: product.name,
      objectUrl,
      file,
      fileName: file.name || `${product.id}.jpg`,
    });
  };

  const uploadPhoto = async (id: string, file: Blob, fileName?: string) => {
    setStatus(`Uploading photo for ${id}…`);
    setCropError("");
    try {
      const draft = drafts[id];
      const form = new FormData();
      form.set("productId", id);
      form.set("file", file, fileName || `${id}.jpg`);
      if (draft?.name) form.set("name", draft.name);
      if (draft?.price) form.set("price", draft.price);
      if (draft?.quantity) form.set("quantity", draft.quantity);
      const res = await fetch("/api/operations/pub/bottleshop/photo", {
        method: "POST",
        body: form,
        credentials: "include",
        cache: "no-store",
      });
      const raw = await res.text();
      let data: { success?: boolean; error?: string } = {};
      try {
        data = raw ? JSON.parse(raw) : {};
      } catch {
        data = {};
      }
      if (!res.ok || !data.success) {
        const msg =
          data.error ||
          (res.status === 413
            ? "Photo too large for the server. Try again — crop should shrink it."
            : `Photo upload failed (${res.status}). Try JPEG from the camera roll.`);
        setStatus(msg);
        setCropError(msg);
        return false;
      }
      await load();
      setStatus("Photo saved. It will show on the bottle shop.");
      return true;
    } catch (error) {
      console.error(error);
      const msg =
        error instanceof Error ? error.message : "Photo upload failed.";
      setStatus(msg);
      setCropError(msg);
      return false;
    }
  };

  const savePizza = async (
    slot: number,
    existingId: string | undefined,
    draft: { name: string; price: string; quantity: string }
  ): Promise<Product | null> => {
    if (!draft.name.trim()) {
      setStatus("Type the pizza name.");
      return null;
    }
    setStatus("Saving pizza…");
    try {
      const res = await fetch("/api/operations/pub/bottleshop", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pizzaSlot: slot,
          existingId,
          name: draft.name.trim(),
          price: Number(draft.price) || 0,
          quantity: Number(draft.quantity) || 0,
        }),
      });
      const data = await res.json();
      if (!data.success) {
        setStatus(data.error || "Could not save pizza");
        return null;
      }
      await load();
      setStatus(`Saved ${data.product.name}. Upload its photo on that line.`);
      return data.product as Product;
    } catch (error) {
      console.error(error);
      setStatus("Could not save pizza.");
      return null;
    }
  };

  const addProduct = async () => {
    if (!newProductName.trim()) {
      setStatus("Product name is required.");
      return;
    }
    setStatus("Adding product…");
    const addingMenu = stockMenuChoice(newProductCategory);
    try {
      const res = await fetch("/api/operations/pub/bottleshop", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newProductName.trim(),
          price: Number(newProductPrice) || 0,
          quantity: Number(newProductQty) || 0,
          category: addingMenu.category,
          ...(addingMenu.coffeeFormat
            ? { coffeeFormat: addingMenu.coffeeFormat }
            : {}),
          ...(addingMenu.coffeeFormat === "1" ? { sizes: [newCoffeeSize] } : {}),
          ...(addingMenu.coffeeFormat === "3" ? { buttons: newCoffeeButtons } : {}),
        }),
      });
      const data = await res.json();
      if (!data.success) {
        setStatus(data.error || "Could not add product");
        return;
      }
      const added = Array.isArray(data.products)
        ? data.products.map((product: Product) => product.name).join(", ")
        : data.product.name;
      setNewProductName("");
      setNewProductPrice("");
      setNewProductQty("1");
      setNewProductCategory("beer");
      setNewCoffeeSize("small");
      setNewCoffeeButtons(["Button 1", "Button 2", "Button 3"]);
      setStatus(
        addingMenu.coffeeFormat === "1"
          ? `Added ${added}. Upload a photo on that size below.`
          : `Added ${added}. Upload a photo below.`
      );
      await load();
    } catch (error) {
      console.error(error);
      setStatus("Could not add product.");
    }
  };

  const confirmPhotoCrop = async () => {
    if (!photoCrop || cropSaving) return;
    setCropSaving(true);
    setCropError("");
    setStatus("Cropping photo…");
    const liveCrop = cropRef.current || crop || FULL_CROP;
    try {
      let cropped: File | null = null;
      try {
        cropped = await exportCroppedJpegFromBlob({
          blob: photoCrop.file,
          crop: liveCrop,
          fileName: photoCrop.fileName,
          maxEdge: 1280,
          quality: 0.82,
        });
      } catch (primary) {
        console.warn("File crop failed, retrying via preview URL", primary);
        try {
          cropped = await exportCroppedJpegFromSrc({
            src: photoCrop.objectUrl,
            crop: liveCrop,
            fileName: photoCrop.fileName,
            maxEdge: 1280,
            quality: 0.82,
          });
        } catch (secondary) {
          console.warn("Preview crop failed, compressing full photo", secondary);
          // Last resort: same path as receipt capture — skip crop geometry.
          cropped = await prepareReceiptFileForOcr(photoCrop.file);
        }
      }
      const ok = await uploadPhoto(
        photoCrop.productId,
        cropped,
        `${photoCrop.productId}.jpg`
      );
      if (ok) closePhotoCrop();
    } catch (error) {
      console.error(error);
      const msg =
        error instanceof Error
          ? error.message
          : "Could not crop photo. Try JPEG from the camera roll.";
      setStatus(msg);
      setCropError(msg);
    } finally {
      setCropSaving(false);
    }
  };

  const addCustomer = async () => {
    if (!newCustomerName.trim()) {
      setStatus("Customer name is required.");
      return;
    }
    if (!newCustomerLogin.trim() && !newCustomerName.includes("@")) {
      setStatus("Username is required (e.g. jsmith@ozintel).");
      return;
    }
    setStatus("Adding customer…");
    try {
      const res = await fetch("/api/operations/pub/bottleshop/customers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newCustomerName.trim(),
          login: newCustomerLogin.trim(),
          phone: newCustomerPhone.trim(),
          note: newCustomerNote.trim(),
        }),
      });
      const data = await res.json();
      if (!data.success) {
        setStatus(data.error || "Could not add customer");
        return;
      }
      setNewCustomerName("");
      setNewCustomerLogin("");
      setNewCustomerPhone("");
      setNewCustomerNote("");
      setStatus(
        `Added ${data.customer.name} — they restore with ${data.customer.login}`
      );
      await load();
    } catch (error) {
      console.error(error);
      setStatus("Could not add customer.");
    }
  };

  const toggleCustomer = async (id: string, active: boolean) => {
    try {
      const res = await fetch("/api/operations/pub/bottleshop/customers", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, active }),
      });
      const data = await res.json();
      if (!data.success) {
        setStatus(data.error || "Update failed");
        return;
      }
      await load();
    } catch (error) {
      console.error(error);
      setStatus("Customer update failed.");
    }
  };

  const deleteCustomer = async (id: string, label: string) => {
    if (
      !window.confirm(
        `Delete ${label} from the bottle shop? They will need to be added again to restore.`
      )
    ) {
      return;
    }
    setStatus(`Deleting ${label}…`);
    try {
      const res = await fetch("/api/operations/pub/bottleshop/customers", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      const data = await res.json();
      if (!data.success) {
        setStatus(data.error || "Delete failed");
        return;
      }
      setStatus(`Deleted ${label}. You can add them again with a restore username.`);
      await load();
    } catch (error) {
      console.error(error);
      setStatus("Customer delete failed.");
    }
  };

  const setOrderStatus = async (id: string, next: Order["status"]) => {
    try {
      const res = await fetch("/api/operations/pub/bottleshop", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "order", id, status: next }),
      });
      const data = await res.json();
      if (!data.success) {
        setStatus(data.error || "Update failed");
        return;
      }
      await load();
    } catch (error) {
      console.error(error);
      setStatus("Order update failed.");
    }
  };

  const deleteOrder = async (id: string, label: string) => {
    if (
      !window.confirm(
        `Delete order for ${label}? This clears it from the ledger.`
      )
    ) {
      return;
    }
    setStatus("Deleting order…");
    try {
      const res = await fetch("/api/operations/pub/bottleshop", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "deleteOrder", id }),
      });
      const data = await res.json();
      if (!data.success) {
        setStatus(data.error || "Delete failed");
        return;
      }
      setStatus("Order deleted.");
      await load();
    } catch (error) {
      console.error(error);
      setStatus("Order delete failed.");
    }
  };

  return (
    <main
      style={{
        fontFamily: "system-ui",
        background: "#0f172a",
        color: "white",
        minHeight: "100vh",
        padding: 24,
      }}
    >
      <p style={{ margin: "0 0 12px" }}>
        <a href="/operations/pub" style={{ color: "#38bdf8" }}>
          ← Pub Operations
        </a>
        {" · "}
        <a href="/bottleshop" style={{ color: "#fbbf24" }}>
          Public /bottleshop
        </a>
      </p>
      <h1 style={{ color: "#f59e0b", marginTop: 0 }}>Bottle Shop ledger</h1>
      <p style={{ color: "#94a3b8" }}>
        Update stock, prices, and photos. After you pick a photo you can crop
        away dead space before it saves. Photos are stored on the server
        (not in git) and show on the public bottle shop. Customer reserves
        write here and text you the bottles + quantities.
      </p>
      <div
        style={{
          marginTop: 12,
          padding: 12,
          borderRadius: 12,
          background: "#1e2937",
          border: "1px solid #334155",
        }}
      >
        <p style={{ margin: "0 0 8px", color: "#e2e8f0" }}>
          Phone badge alerts · reserved now:{" "}
          <strong style={{ color: "#fbbf24" }}>{reservedCount}</strong>
        </p>
        <p style={{ margin: "0 0 10px", color: "#94a3b8", fontSize: "0.9rem" }}>
          Install OzIntel to your home screen, open this ledger, then enable
          alerts on that phone (iPhone needs iOS 16.4+ home-screen app).
        </p>
        <button
          type="button"
          onClick={async () => {
            setPushStatus("Enabling…");
            try {
              await enableBottleShopPush();
              await syncAppBadge(reservedCount);
              setPushStatus(
                "Enabled on this device. New orders will badge the OzIntel icon."
              );
            } catch (error) {
              setPushStatus(
                error instanceof Error ? error.message : "Could not enable push"
              );
            }
          }}
          style={{
            padding: "10px 14px",
            borderRadius: 8,
            border: "none",
            background: "#7c3aed",
            color: "white",
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          Enable phone badge alerts
        </button>
        {pushStatus ? (
          <p style={{ margin: "10px 0 0", color: "#c4b5fd" }}>{pushStatus}</p>
        ) : null}
      </div>
      {status ? (
        <p style={{ color: "#93c5fd" }}>{status}</p>
      ) : null}
      {loading ? (
        <p style={{ color: "#94a3b8" }}>Loading…</p>
      ) : (
        <>
          <h2 style={{ marginTop: 28 }}>Tuesday draw</h2>
          <p style={{ color: "#94a3b8", marginTop: 0 }}>
            Change this amount each week. It updates the brown Tue Nite Draw
            button on{" "}
            <a href="/bottleshop" style={{ color: "#fbbf24" }}>
              /bottleshop
            </a>
            .
          </p>
          <div
            style={{
              background: "#1e2937",
              border: "1px solid #334155",
              borderRadius: 12,
              padding: 12,
              marginBottom: 12,
              display: "flex",
              flexWrap: "wrap",
              gap: 8,
              alignItems: "center",
            }}
          >
            <span style={{ fontWeight: 700 }}>Tue Nite Draw $</span>
            <input
              inputMode="numeric"
              value={drawAmount}
              onChange={(e) => setDrawAmount(e.target.value.replace(/[^\d.]/g, ""))}
              style={{
                width: 120,
                padding: "10px 12px",
                borderRadius: 8,
                border: "1px solid #475569",
                background: "#0f172a",
                color: "white",
                fontSize: "1.1rem",
              }}
            />
            <button
              type="button"
              onClick={() => void saveDrawAmount()}
              style={{
                padding: "10px 14px",
                borderRadius: 8,
                border: "none",
                background: "#b45309",
                color: "white",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              Save
            </button>
            <span style={{ color: "#94a3b8" }}>
              {tueDrawLabel(drawAmount) || "Type an amount"}
            </span>
          </div>
          <h2 style={{ marginTop: 8 }}>Public hub buttons</h2>
          <p style={{ color: "#94a3b8", marginTop: 0 }}>
            The other brown button under Cruisers. Edit the wording anytime.
          </p>
          <div
            style={{
              background: "#1e2937",
              border: "1px solid #334155",
              borderRadius: 12,
              padding: 12,
              marginBottom: 12,
              display: "grid",
              gap: 12,
            }}
          >
            {hubButtons.filter((btn) => btn.id !== "tue-draw").map((btn) => (
              <div
                key={btn.id}
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: 8,
                  alignItems: "center",
                }}
              >
                <input
                  value={hubDrafts[btn.id] ?? btn.label}
                  onChange={(e) =>
                    setHubDrafts((prev) => ({
                      ...prev,
                      [btn.id]: e.target.value,
                    }))
                  }
                  style={{
                    flex: "1 1 220px",
                    padding: "10px 12px",
                    borderRadius: 8,
                    border: "1px solid #475569",
                    background: "#0f172a",
                    color: "white",
                  }}
                />
                <button
                  type="button"
                  onClick={() => void saveHubButton(btn.id)}
                  style={{
                    padding: "10px 14px",
                    borderRadius: 8,
                    border: "none",
                    background: "#b45309",
                    color: "white",
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  Save
                </button>
              </div>
            ))}
          </div>

          <h2 style={{ marginTop: 28 }}>Customers</h2>
          <p style={{ color: "#94a3b8", marginTop: 0 }}>
            Add people one by one with a restore username like{" "}
            <code>jsmith@ozintel</code>. They open /bottleshop and Restore My
            Account with that username — no invite codes.
          </p>
          <div
            style={{
              background: "#1e2937",
              border: "1px solid #334155",
              borderRadius: 12,
              padding: 12,
              marginBottom: 12,
            }}
          >
            <input
              value={newCustomerName}
              onChange={(e) => setNewCustomerName(e.target.value)}
              placeholder="Customer name"
              style={{
                width: "100%",
                boxSizing: "border-box",
                marginBottom: 8,
                padding: 10,
                borderRadius: 8,
                border: "1px solid #475569",
                background: "#0f172a",
                color: "white",
              }}
            />
            <input
              value={newCustomerLogin}
              onChange={(e) => setNewCustomerLogin(e.target.value)}
              placeholder="Username for restore (e.g. jsmith@ozintel)"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              style={{
                width: "100%",
                boxSizing: "border-box",
                marginBottom: 8,
                padding: 10,
                borderRadius: 8,
                border: "1px solid #475569",
                background: "#0f172a",
                color: "white",
              }}
            />
            <input
              value={newCustomerPhone}
              onChange={(e) => setNewCustomerPhone(e.target.value)}
              placeholder="Phone (optional)"
              style={{
                width: "100%",
                boxSizing: "border-box",
                marginBottom: 8,
                padding: 10,
                borderRadius: 8,
                border: "1px solid #475569",
                background: "#0f172a",
                color: "white",
              }}
            />
            <input
              value={newCustomerNote}
              onChange={(e) => setNewCustomerNote(e.target.value)}
              placeholder="Note (optional)"
              style={{
                width: "100%",
                boxSizing: "border-box",
                marginBottom: 8,
                padding: 10,
                borderRadius: 8,
                border: "1px solid #475569",
                background: "#0f172a",
                color: "white",
              }}
            />
            <button
              type="button"
              onClick={() => void addCustomer()}
              style={{
                padding: "10px 14px",
                borderRadius: 8,
                border: "none",
                background: "#b45309",
                color: "white",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              Add customer
            </button>
          </div>
          {customers.length === 0 ? (
            <p style={{ color: "#94a3b8" }}>No customers yet.</p>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {customers.map((c) => (
                <div
                  key={c.id}
                  style={{
                    background: "#1e2937",
                    border: "1px solid #334155",
                    borderRadius: 12,
                    padding: 12,
                    opacity: c.active ? 1 : 0.55,
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      gap: 8,
                      flexWrap: "wrap",
                    }}
                  >
                    <strong>{c.name}</strong>
                    <span style={{ color: c.active ? "#86efac" : "#fca5a5" }}>
                      {c.active ? "active" : "disabled"}
                    </span>
                  </div>
                  <p style={{ margin: "6px 0", color: "#fde68a" }}>
                    Restore as: {c.login || c.name}
                  </p>
                  {c.phone ? (
                    <p style={{ margin: "6px 0", color: "#94a3b8" }}>{c.phone}</p>
                  ) : null}
                  {c.note ? (
                    <p style={{ margin: "6px 0", color: "#94a3b8" }}>{c.note}</p>
                  ) : null}
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <button
                      type="button"
                      onClick={() => void toggleCustomer(c.id, !c.active)}
                      style={{
                        padding: "8px 12px",
                        borderRadius: 8,
                        border: "none",
                        background: c.active ? "#7f1d1d" : "#15803d",
                        color: "white",
                        cursor: "pointer",
                      }}
                    >
                      {c.active ? "Disable" : "Enable"}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void deleteCustomer(
                          c.id,
                          c.login || c.name || "customer"
                        )
                      }
                      style={{
                        padding: "8px 12px",
                        borderRadius: 8,
                        border: "none",
                        background: "#991b1b",
                        color: "white",
                        cursor: "pointer",
                        fontWeight: 700,
                      }}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <h2 style={{ marginTop: 36 }}>Pizzas</h2>
          <p style={{ margin: "0 0 12px", color: "#94a3b8" }}>
            Two pizzas. Type each name, save it, then upload that pizza’s photo.
            Both show on the Pizza shelf.
          </p>
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {pizzaSlots(products).map((slotProduct, index) => {
              const slot = index + 1;
              const saved = slotProduct
                ? drafts[slotProduct.id] || {
                    name: slotProduct.name,
                    price: String(slotProduct.price),
                    quantity: String(slotProduct.quantity),
                    stock: "pizza",
                    buttons: normalizeCoffee3Buttons(slotProduct.buttons),
                  }
                : null;
              const draft = saved || blankPizza[index] || BLANK_PIZZA;
              const setDraft = (
                next: { name: string; price: string; quantity: string }
              ) => {
                if (slotProduct && saved) {
                  setDrafts((prev) => ({
                    ...prev,
                    [slotProduct.id]: { ...saved, ...next },
                  }));
                  return;
                }
                setBlankPizza((prev) => ({ ...prev, [index]: next }));
              };
              return (
                <div
                  key={slotProduct?.id || `pizza-blank-${index}`}
                  style={{
                    background: "#1e2937",
                    border: "1px solid #334155",
                    borderRadius: 12,
                    padding: 12,
                    display: "grid",
                    gridTemplateColumns: "64px 1fr",
                    gap: 12,
                  }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={slotProduct?.imageUrl || "/bottleshop/wine-01.svg"}
                    alt=""
                    width={64}
                    height={84}
                    style={{
                      width: 64,
                      height: 84,
                      objectFit: "cover",
                      borderRadius: 8,
                      background: "#0f172a",
                    }}
                  />
                  <div>
                    <div
                      style={{
                        marginBottom: 6,
                        color: "#fdba74",
                        fontWeight: 700,
                      }}
                    >
                      Pizza {slot}
                    </div>
                    <input
                      value={draft.name}
                      placeholder="Type this pizza"
                      onChange={(e) =>
                        setDraft({ ...draft, name: e.target.value })
                      }
                      style={{
                        width: "100%",
                        boxSizing: "border-box",
                        marginBottom: 8,
                        padding: 8,
                        borderRadius: 8,
                        border: "1px solid #475569",
                        background: "#0f172a",
                        color: "white",
                      }}
                    />
                    <div
                      style={{
                        display: "flex",
                        gap: 8,
                        flexWrap: "wrap",
                        alignItems: "center",
                      }}
                    >
                      <label style={{ fontSize: "0.85rem", color: "#94a3b8" }}>
                        Price
                        <input
                          type="number"
                          step="0.01"
                          value={draft.price}
                          onChange={(e) =>
                            setDraft({ ...draft, price: e.target.value })
                          }
                          style={{
                            display: "block",
                            width: 90,
                            marginTop: 4,
                            padding: 8,
                            borderRadius: 8,
                            border: "1px solid #475569",
                            background: "#0f172a",
                            color: "white",
                          }}
                        />
                      </label>
                      <label style={{ fontSize: "0.85rem", color: "#94a3b8" }}>
                        Qty
                        <input
                          type="number"
                          value={draft.quantity}
                          onChange={(e) =>
                            setDraft({ ...draft, quantity: e.target.value })
                          }
                          style={{
                            display: "block",
                            width: 90,
                            marginTop: 4,
                            padding: 8,
                            borderRadius: 8,
                            border: "1px solid #475569",
                            background: "#0f172a",
                            color: "white",
                          }}
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          void savePizza(slot, slotProduct?.id, draft)
                        }
                        style={{
                          marginTop: 18,
                          padding: "10px 14px",
                          borderRadius: 8,
                          border: "none",
                          background: "#1d4ed8",
                          color: "white",
                          fontWeight: 600,
                          cursor: "pointer",
                        }}
                      >
                        Save
                      </button>
                      <label
                        style={{
                          position: "relative",
                          marginTop: 18,
                          padding: "10px 14px",
                          borderRadius: 8,
                          background: "#b45309",
                          color: "white",
                          fontWeight: 600,
                          cursor: "pointer",
                          display: "inline-block",
                          overflow: "hidden",
                        }}
                      >
                        Upload photo
                        <input
                          type="file"
                          accept="image/*"
                          {...(phoneCamera
                            ? { capture: "environment" as const }
                            : {})}
                          style={{
                            position: "absolute",
                            inset: 0,
                            opacity: 0,
                            width: "100%",
                            height: "100%",
                            cursor: "pointer",
                          }}
                          onChange={(e) => {
                            const picked = e.target.files?.[0];
                            e.target.value = "";
                            if (!picked) return;
                            const useFile = (product: Product) => {
                              void picked.arrayBuffer().then(
                                (bytes) => {
                                  beginPhotoCrop(
                                    product,
                                    new File(
                                      [bytes],
                                      picked.name || `${product.id}.jpg`,
                                      {
                                        type: picked.type || "image/jpeg",
                                        lastModified: picked.lastModified,
                                      }
                                    )
                                  );
                                },
                                () => beginPhotoCrop(product, picked)
                              );
                            };
                            if (slotProduct) {
                              useFile(slotProduct);
                              return;
                            }
                            void savePizza(slot, undefined, draft).then(
                              (created) => {
                                if (created) useFile(created);
                              }
                            );
                          }}
                        />
                      </label>
                      {slotProduct ? (
                        <button
                          type="button"
                          onClick={() =>
                            void deleteProduct(
                              slotProduct.id,
                              draft.name || slotProduct.name
                            )
                          }
                          style={{
                            marginTop: 18,
                            padding: "10px 14px",
                            borderRadius: 8,
                            border: "none",
                            background: "#991b1b",
                            color: "white",
                            fontWeight: 700,
                            cursor: "pointer",
                          }}
                        >
                          Delete
                        </button>
                      ) : null}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <h2 style={{ marginTop: 36 }}>Stock</h2>
          <div
            style={{
              background: "#1e2937",
              border: "1px solid #334155",
              borderRadius: 12,
              padding: 12,
              marginBottom: 12,
            }}
          >
            <p style={{ margin: "0 0 8px", color: "#94a3b8" }}>
              {stockMenuChoice(newProductCategory).coffeeFormat === "1"
                ? "Name the coffee and pick one cup size. Add it again for another size. A size you delete stays off."
                : stockMenuChoice(newProductCategory).coffeeFormat === "2"
                  ? "Name the drink. Customers see Large, then Choc, Strawb, Caramel, and Vanilla."
                  : stockMenuChoice(newProductCategory).coffeeFormat === "3"
                    ? "Name the drink, then edit the three buttons."
                    : stockMenuChoice(newProductCategory).coffeeFormat === "4"
                      ? "Name the drink. Customers see Large, then the price and quantity."
                      : "Add a new item (e.g. 24pk cider), then upload its photo."}
            </p>
            <input
              value={newProductName}
              onChange={(e) => setNewProductName(e.target.value)}
              placeholder={
                stockMenuChoice(newProductCategory).category === "coffee"
                  ? "Coffee name (e.g. Long black)"
                  : "Product name"
              }
              style={{
                width: "100%",
                boxSizing: "border-box",
                marginBottom: 8,
                padding: 10,
                borderRadius: 8,
                border: "1px solid #475569",
                background: "#0f172a",
                color: "white",
              }}
            />
            <select
              value={newProductCategory}
              onChange={(e) =>
                setNewProductCategory(e.target.value as BottleCategory)
              }
              style={{
                width: "100%",
                boxSizing: "border-box",
                marginBottom: 8,
                padding: 10,
                borderRadius: 8,
                border: "1px solid #475569",
                background: "#0f172a",
                color: "white",
              }}
            >
              {STOCK_MENU.filter((c) => c.category !== "pizza").map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
            {stockMenuChoice(newProductCategory).coffeeFormat === "3" ? (
              <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
                {newCoffeeButtons.map((label, index) => (
                  <input
                    key={index}
                    value={label}
                    onChange={(e) =>
                      setNewCoffeeButtons((prev) => {
                        const next = [...prev] as [string, string, string];
                        next[index] = e.target.value;
                        return next;
                      })
                    }
                    style={{
                      flex: 1,
                      minWidth: 0,
                      padding: 10,
                      borderRadius: 8,
                      border: "1px solid #475569",
                      background: "#0f172a",
                      color: "white",
                    }}
                  />
                ))}
              </div>
            ) : null}
            {stockMenuChoice(newProductCategory).coffeeFormat === "1" ? (
              <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
                {COFFEE_SIZES.map((size) => {
                  const on = newCoffeeSize === size.slug;
                  return (
                    <button
                      key={size.slug}
                      type="button"
                      onClick={() => setNewCoffeeSize(size.slug)}
                      style={{
                        flex: 1,
                        padding: "10px 8px",
                        borderRadius: 8,
                        border: on ? "none" : "1px solid #475569",
                        background: on ? "#9a3412" : "#0f172a",
                        color: "white",
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      {size.label}
                    </button>
                  );
                })}
              </div>
            ) : null}
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <input
                value={newProductPrice}
                onChange={(e) => setNewProductPrice(e.target.value)}
                placeholder="Price"
                inputMode="decimal"
                style={{
                  flex: 1,
                  minWidth: 100,
                  padding: 10,
                  borderRadius: 8,
                  border: "1px solid #475569",
                  background: "#0f172a",
                  color: "white",
                }}
              />
              <input
                value={newProductQty}
                onChange={(e) => setNewProductQty(e.target.value)}
                placeholder="Qty"
                inputMode="numeric"
                style={{
                  flex: 1,
                  minWidth: 80,
                  padding: 10,
                  borderRadius: 8,
                  border: "1px solid #475569",
                  background: "#0f172a",
                  color: "white",
                }}
              />
              <button
                type="button"
                onClick={() => void addProduct()}
                style={{
                  padding: "10px 14px",
                  borderRadius: 8,
                  border: "none",
                  background: "#b45309",
                  color: "white",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                Add product
              </button>
            </div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {products
              .filter((p) => p.category !== "pizza")
              .map((p) => {
              const draft = drafts[p.id] || {
                name: p.name,
                price: String(p.price),
                quantity: String(p.quantity),
                stock: stockMenuValue(p.category || "beer", p.coffeeFormat),
                buttons: normalizeCoffee3Buttons(p.buttons),
              };
              return (
                <div
                  key={p.id}
                  style={{
                    background: "#1e2937",
                    border: "1px solid #334155",
                    borderRadius: 12,
                    padding: 12,
                    display: "grid",
                    gridTemplateColumns: "64px 1fr",
                    gap: 12,
                  }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={p.imageUrl}
                    alt=""
                    width={64}
                    height={84}
                    style={{
                      width: 64,
                      height: 84,
                      objectFit: "cover",
                      borderRadius: 8,
                    }}
                  />
                  <div>
                    <input
                      value={draft.name}
                      onChange={(e) =>
                        setDrafts((prev) => ({
                          ...prev,
                          [p.id]: { ...draft, name: e.target.value },
                        }))
                      }
                      style={{
                        width: "100%",
                        boxSizing: "border-box",
                        marginBottom: 8,
                        padding: 8,
                        borderRadius: 8,
                        border: "1px solid #475569",
                        background: "#0f172a",
                        color: "white",
                      }}
                    />
                    <div
                      style={{
                        display: "flex",
                        gap: 8,
                        flexWrap: "wrap",
                        alignItems: "center",
                      }}
                    >
                      <label style={{ fontSize: "0.85rem", color: "#94a3b8" }}>
                        Price
                        <input
                          type="number"
                          step="0.01"
                          value={draft.price}
                          onChange={(e) =>
                            setDrafts((prev) => ({
                              ...prev,
                              [p.id]: { ...draft, price: e.target.value },
                            }))
                          }
                          style={{
                            display: "block",
                            width: 90,
                            marginTop: 4,
                            padding: 8,
                            borderRadius: 8,
                            border: "1px solid #475569",
                            background: "#0f172a",
                            color: "white",
                          }}
                        />
                      </label>
                      <label style={{ fontSize: "0.85rem", color: "#94a3b8" }}>
                        Qty
                        <input
                          type="number"
                          value={draft.quantity}
                          onChange={(e) =>
                            setDrafts((prev) => ({
                              ...prev,
                              [p.id]: { ...draft, quantity: e.target.value },
                            }))
                          }
                          style={{
                            display: "block",
                            width: 90,
                            marginTop: 4,
                            padding: 8,
                            borderRadius: 8,
                            border: "1px solid #475569",
                            background: "#0f172a",
                            color: "white",
                          }}
                        />
                      </label>
                      <label style={{ fontSize: "0.85rem", color: "#94a3b8" }}>
                        Shelf
                        <select
                          value={draft.stock}
                          onChange={(e) =>
                            setDrafts((prev) => ({
                              ...prev,
                              [p.id]: {
                                ...draft,
                                stock: e.target.value,
                              },
                            }))
                          }
                          style={{
                            display: "block",
                            width: 140,
                            marginTop: 4,
                            padding: 8,
                            borderRadius: 8,
                            border: "1px solid #475569",
                            background: "#0f172a",
                            color: "white",
                          }}
                        >
                          {STOCK_MENU.map((c) => (
                            <option key={c.value} value={c.value}>
                              {c.label}
                            </option>
                          ))}
                        </select>
                      </label>
                      {stockMenuChoice(draft.stock).coffeeFormat === "3" ? (
                        <div style={{ display: "flex", gap: 6, width: "100%" }}>
                          {draft.buttons.map((label, index) => (
                            <input
                              key={index}
                              value={label}
                              onChange={(e) =>
                                setDrafts((prev) => {
                                  const buttons = [...draft.buttons] as [
                                    string,
                                    string,
                                    string,
                                  ];
                                  buttons[index] = e.target.value;
                                  return {
                                    ...prev,
                                    [p.id]: { ...draft, buttons },
                                  };
                                })
                              }
                              style={{
                                flex: 1,
                                minWidth: 0,
                                padding: 8,
                                borderRadius: 8,
                                border: "1px solid #475569",
                                background: "#0f172a",
                                color: "white",
                              }}
                            />
                          ))}
                        </div>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => saveProduct(p.id)}
                        style={{
                          marginTop: 18,
                          padding: "10px 14px",
                          borderRadius: 8,
                          border: "none",
                          background: "#1d4ed8",
                          color: "white",
                          fontWeight: 600,
                          cursor: "pointer",
                        }}
                      >
                        Save
                      </button>
                      <label
                        style={{
                          position: "relative",
                          marginTop: 18,
                          padding: "10px 14px",
                          borderRadius: 8,
                          background: "#b45309",
                          color: "white",
                          fontWeight: 600,
                          cursor: "pointer",
                          display: "inline-block",
                          overflow: "hidden",
                        }}
                      >
                        Upload photo
                        <input
                          type="file"
                          accept="image/*"
                          {...(phoneCamera ? { capture: "environment" as const } : {})}
                          style={{
                            position: "absolute",
                            inset: 0,
                            opacity: 0,
                            width: "100%",
                            height: "100%",
                            cursor: "pointer",
                          }}
                          onChange={(e) => {
                            const picked = e.target.files?.[0];
                            e.target.value = "";
                            if (!picked) {
                              beginPhotoCrop(p, picked);
                              return;
                            }
                            void picked.arrayBuffer().then(
                              (bytes) => {
                                beginPhotoCrop(
                                  p,
                                  new File(
                                    [bytes],
                                    picked.name || `${p.id}.jpg`,
                                    {
                                      type: picked.type || "image/jpeg",
                                      lastModified: picked.lastModified,
                                    }
                                  )
                                );
                              },
                              () => beginPhotoCrop(p, picked)
                            );
                          }}
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => void deleteProduct(p.id, draft.name || p.name)}
                        style={{
                          marginTop: 18,
                          padding: "10px 14px",
                          borderRadius: 8,
                          border: "none",
                          background: "#991b1b",
                          color: "white",
                          fontWeight: 600,
                          cursor: "pointer",
                        }}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <h2 style={{ marginTop: 36 }}>Orders</h2>
          {orders.length === 0 ? (
            <p style={{ color: "#94a3b8" }}>No reserves yet.</p>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {orders.map((o) => (
                <div
                  key={o.id}
                  style={{
                    background: "#1e2937",
                    border: "1px solid #334155",
                    borderRadius: 12,
                    padding: 14,
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      gap: 8,
                      flexWrap: "wrap",
                    }}
                  >
                    <strong>{o.customerName}</strong>
                    <span style={{ color: "#94a3b8" }}>
                      {formatWhen(o.createdAt)}
                    </span>
                  </div>
                  <ul style={{ margin: "8px 0", paddingLeft: 18 }}>
                    {o.lines.map((l) => (
                      <li key={`${o.id}-${l.productId}-${l.milk || ""}`}>
                        {l.quantity}× {l.name} ({money(l.unitPrice)})
                      </li>
                    ))}
                  </ul>
                  <p style={{ margin: "0 0 8px" }}>
                    Total {money(o.total)} ·{" "}
                    <span style={{ color: "#fbbf24" }}>{o.status}</span>
                  </p>
                  {o.customerNote ? (
                    <p style={{ color: "#94a3b8", marginTop: 0 }}>
                      Note: {o.customerNote}
                    </p>
                  ) : null}
                  <OrderReplyBox
                    order={o}
                    onDone={(message) => {
                      void load().then(() => setStatus(message));
                    }}
                  />
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <button
                      type="button"
                      onClick={() => setOrderStatus(o.id, "collected")}
                      style={{
                        padding: "6px 9px",
                        borderRadius: 8,
                        border: "none",
                        background: "#15803d",
                        color: "white",
                        cursor: "pointer",
                        fontSize: "0.75rem",
                      }}
                    >
                      Collected
                    </button>
                    <button
                      type="button"
                      onClick={() => setOrderStatus(o.id, "cancelled")}
                      style={{
                        padding: "6px 9px",
                        borderRadius: 8,
                        border: "none",
                        background: "#7f1d1d",
                        color: "white",
                        cursor: "pointer",
                        fontSize: "0.75rem",
                      }}
                    >
                      Cancelled
                    </button>
                    <button
                      type="button"
                      onClick={() => setOrderStatus(o.id, "reserved")}
                      style={{
                        padding: "6px 9px",
                        borderRadius: 8,
                        border: "none",
                        background: "#334155",
                        color: "white",
                        cursor: "pointer",
                        fontSize: "0.75rem",
                      }}
                    >
                      Reserved
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void deleteOrder(o.id, o.customerName || "customer")
                      }
                      style={{
                        padding: "6px 9px",
                        borderRadius: 8,
                        border: "none",
                        background: "#991b1b",
                        color: "white",
                        cursor: "pointer",
                        fontWeight: 700,
                        fontSize: "0.75rem",
                      }}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {photoCrop ? (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 9999,
            background: "rgba(2, 6, 23, 0.82)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "max(12px, env(safe-area-inset-top, 0px)) 12px max(12px, env(safe-area-inset-bottom, 0px))",
          }}
          role="dialog"
          aria-modal="true"
          aria-label="Crop bottle photo"
        >
          <div
            style={{
              width: "100%",
              maxWidth: 720,
              maxHeight: "92vh",
              display: "flex",
              flexDirection: "column",
              background: "#0f172a",
              border: "1px solid #334155",
              borderRadius: 14,
              color: "white",
              overflow: "hidden",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                gap: 12,
                alignItems: "flex-start",
                padding: 16,
                paddingBottom: 10,
                flexShrink: 0,
              }}
            >
              <div>
                <h2 style={{ margin: 0, fontSize: 20 }}>Crop bottle photo</h2>
                <p style={{ margin: "6px 0 0", color: "#94a3b8", fontSize: 14 }}>
                  Drag the border to cut away dead space around{" "}
                  {photoCrop.productName}.
                </p>
              </div>
              <button
                type="button"
                disabled={cropSaving}
                onClick={closePhotoCrop}
                style={{
                  background: "transparent",
                  border: "none",
                  color: "#94a3b8",
                  cursor: cropSaving ? "not-allowed" : "pointer",
                  fontWeight: 600,
                }}
              >
                Close
              </button>
            </div>
            <div
              style={{
                flex: "1 1 auto",
                minHeight: 0,
                overflow: "auto",
                padding: "0 16px",
              }}
            >
              <ReceiptCropEditor
                key={photoCrop.objectUrl}
                src={photoCrop.objectUrl}
                initialCrop={FULL_CROP}
                theme="dark"
                frameHeight="min(42vh, 360px)"
                onCropChange={onCropChange}
              />
              {cropError ? (
                <p
                  style={{
                    margin: "10px 0 0",
                    color: "#fca5a5",
                    fontSize: 14,
                    lineHeight: 1.4,
                  }}
                >
                  {cropError}
                </p>
              ) : null}
            </div>
            <div
              style={{
                display: "flex",
                justifyContent: "flex-end",
                gap: 8,
                flexWrap: "wrap",
                padding: 16,
                paddingTop: 12,
                borderTop: "1px solid #334155",
                background: "#0f172a",
                flexShrink: 0,
              }}
            >
              <button
                type="button"
                disabled={cropSaving}
                onClick={closePhotoCrop}
                style={{
                  padding: "12px 16px",
                  borderRadius: 8,
                  border: "1px solid #475569",
                  background: "transparent",
                  color: "white",
                  fontWeight: 600,
                  cursor: cropSaving ? "not-allowed" : "pointer",
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={cropSaving}
                onClick={() => void confirmPhotoCrop()}
                style={{
                  padding: "12px 16px",
                  borderRadius: 8,
                  border: "none",
                  background: cropSaving ? "#475569" : "#b45309",
                  color: "white",
                  fontWeight: 700,
                  cursor: cropSaving ? "not-allowed" : "pointer",
                }}
              >
                {cropSaving ? "Uploading…" : "Crop & upload"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </main>
  );
}

export default function BottleShopAdminPage() {
  return (
    <OpsGate permission="pubOps" section="Pub Bottle Shop">
      <BottleShopAdminInner />
    </OpsGate>
  );
}
