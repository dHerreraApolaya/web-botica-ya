import { useQuery } from '@tanstack/react-query';
import { ordersApi } from '../data/ordersApi';

export const useDeliveryZones = () =>
  useQuery({ queryKey: ['delivery-zones'], queryFn: ordersApi.deliveryZones, staleTime: 300000 });
