import { useQuery } from '@tanstack/react-query';
import { ordersApi } from '../data/ordersApi';

export const usePickupPoints = () =>
  useQuery({ queryKey: ['pickup-points'], queryFn: ordersApi.pickupPoints, staleTime: 300000 });
