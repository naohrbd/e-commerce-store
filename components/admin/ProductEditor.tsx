"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { ProductForm } from "@/components/admin/ProductForm";
import { AdminError, AdminLoading } from "@/components/admin/AdminStates";
import { detailToFormValues, emptyProduct, type ProductFormOutput } from "@/components/admin/product-form-schema";
import { useCreateProductMutation, useGetAdminProductQuery, useUpdateProductMutation } from "@/redux/api/adminApi";
import { apiErrorMessage } from "@/redux/api/baseApi";
import { useAppDispatch } from "@/redux/hooks";
import { toastAdded } from "@/redux/features/ui/uiSlice";

export function NewProduct() {
  const router = useRouter();
  const [createProduct] = useCreateProductMutation();
  const [serverError, setServerError] = useState<string | null>(null);
  const [initial] = useState(emptyProduct);

  async function onSubmit(values: ProductFormOutput) {
    setServerError(null);
    try {
      const created = await createProduct(values).unwrap();
      router.push(`/admin/products/${created.id}`);
      // Next keeps this route mounted (hidden) for back/forward navigation, so
      // clear it — otherwise "New product" would reopen with the last product's data.
      return emptyProduct();
    } catch (err) {
      setServerError(apiErrorMessage(err, "Couldn't create the product."));
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  return <ProductForm mode="create" initial={initial} onSubmit={onSubmit} serverError={serverError} />;
}

export function EditProduct() {
  const { id } = useParams<{ id: string }>();
  const { data, error, isLoading, refetch } = useGetAdminProductQuery(id);
  const [updateProduct] = useUpdateProductMutation();
  const [serverError, setServerError] = useState<string | null>(null);
  const dispatch = useAppDispatch();

  if (isLoading) return <AdminLoading label="Loading product" />;
  if (error || !data) return <AdminError error={error} onRetry={refetch} />;

  async function onSubmit(values: ProductFormOutput) {
    setServerError(null);
    try {
      const updated = await updateProduct({ id, body: values }).unwrap();
      dispatch(toastAdded({ kind: "success", title: "Product saved", description: updated.name }));
      // Reset to the server's copy so newly created variants carry their ids on the next save.
      return detailToFormValues(updated);
    } catch (err) {
      setServerError(apiErrorMessage(err, "Couldn't save the product."));
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  return <ProductForm key={data.id} mode="edit" initial={detailToFormValues(data)} onSubmit={onSubmit} serverError={serverError} />;
}
